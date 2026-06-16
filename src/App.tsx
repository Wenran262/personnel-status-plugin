import { useTranslation } from "react-i18next";
import { dashboard, DashboardState, bitable, workspace } from "@lark-base-open/js-sdk";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Button, Input, Select, Tag, Spin, Toast } from "@douyinfe/semi-ui";
import { useTheme, useConfig, IPluginConfig } from "./hooks/index";
// import '@lark-base-open/js-sdk/dist/style/dashboard.css';
import "./App.scss";
import classnames from "classnames";

type StatusType = 'empty' | 'unit-only' | 'name-only' | 'not-found' | 'found' | 'loading';

function App() {
  const { bgColor, textColor } = useTheme();
  const { t } = useTranslation();

  const isCreate = dashboard.state === DashboardState.Create;
  const isConfig = dashboard.state === DashboardState.Config || isCreate;
  const isView = dashboard.state === DashboardState.View;

  // Config state
  const [config, setConfig] = useState<IPluginConfig>({});
  const [unitFieldId, setUnitFieldId] = useState("");
  const [nameFieldId, setNameFieldId] = useState("");
  const [statusFieldId, setStatusFieldId] = useState("");
  const [customPrompt, setCustomPrompt] = useState("");

  // Field list (populated from selected base)
  const [fields, setFields] = useState<{ id: string; name: string; type: number }[]>([]);
  const [selectedBaseName, setSelectedBaseName] = useState("");

  // View state
  const [status, setStatus] = useState<StatusType>('empty');
  const [statusValue, setStatusValue] = useState("");

  const loadConfig = useCallback((res: any) => {
    const cfg = res?.customConfig as IPluginConfig || {};
    setConfig(cfg);
    setUnitFieldId(cfg.unitFieldId || "");
    setNameFieldId(cfg.nameFieldId || "");
    setStatusFieldId(cfg.statusFieldId || "");
    setCustomPrompt(cfg.customPrompt || "");
  }, []);

  useConfig(loadConfig);

  // Load config on mount
  useEffect(() => {
    (async () => {
      try {
        const cfg = await dashboard.getConfig();
        loadConfig(cfg);
      } catch (e) {}
    })();
  }, [loadConfig]);

  // Load fields from selected base
  useEffect(() => {
    (async () => {
      if (!config.baseToken && !isConfig) return;
      try {
        // Try to get table info from current base
        const tableList = await bitable.getTableList?.();
        if (!tableList || tableList.length === 0) return;

        // Use first table (or configured table)
        const tableId = config.tableId || tableList[0]?.id;
        if (!tableId) return;

        const table = await bitable.getTable(tableId);
        const fieldList = await table.getFieldList();
        setFields(fieldList.map((f: any) => ({ id: f.id, name: f.name, type: f.type })));

        // Try to get base name
        try { const info = await bitable.getBase?.(); setSelectedBaseName(info?.name || ""); } catch (e) {}
      } catch (e) {
        console.log("Fields not yet available (config in progress)");
      }
    })();
  }, [config.baseToken, isConfig]);

  // In view mode: query data and determine status
  useEffect(() => {
    if (!isView) return;
    (async () => {
      setStatus('loading');
      try {
        const tableList = await bitable.getTableList();
        if (!tableList?.length) { setStatus('empty'); return; }
        const tableId = config.tableId || tableList[0]?.id;
        if (!tableId) { setStatus('empty'); return; }
        const table = await bitable.getTable(tableId);

        // Get all field names/types for filtering
        const fieldL = await table.getFieldList();
        const fieldMap = new Map(fieldL.map((f: any) => [f.id, f.name]));

        // Read records
        const records = await table.getRecordList();
        const rawRecords = records.map((r: any) => {
          const fields: Record<string, any> = {};
          (r.fields || []).forEach((f: any) => { fields[f.id] = f.value; });
          return fields;
        });

        const unitField = config.unitFieldId;
        const nameField = config.nameFieldId;

        // Get first non-empty values for reference
        const unitValues = rawRecords.map(r => r[unitField]).filter(Boolean);
        const nameValues = rawRecords.map(r => r[nameField]).filter(Boolean);
        const currentUnit = unitValues[0] || "";
        const currentName = nameValues[0] || "";

        if (!currentUnit && !currentName) { setStatus('empty'); return; }
        if (!currentName) { setStatus('unit-only'); return; }
        if (!currentUnit) { setStatus('name-only'); return; }

        // Both have values - search for matching record
        const match = rawRecords.find(r => {
          const uv = String(r[unitField] || "").trim();
          const nv = String(r[nameField] || "").trim();
          return uv === currentUnit && nv === currentName;
        });

        if (match && config.statusFieldId) {
          setStatus('found');
          setStatusValue(String(match[config.statusFieldId] || "")); return;
        }
        setStatus('not-found');
      } catch (e) {
        console.error(e);
        setStatus('not-found');
      }
    })();
  }, [isView, config]);

  function saveConfig() {
    if (!unitFieldId || !nameFieldId || !statusFieldId) {
      Toast.error("请选择所有字段");
      return;
    }
    dashboard.saveConfig({
      customConfig: { unitFieldId, nameFieldId, statusFieldId, customPrompt },
      dataConditions: [],
    } as any);
    Toast.success("配置已保存");
  }

  const statusIcon = useMemo(() => {
    switch (status) {
      case 'empty': case 'unit-only': case 'name-only': return '⚠️';
      case 'not-found': return '❌';
      case 'found': return '✅';
      case 'loading': return '⏳';
      default: return '';
    }
  }, [status]);

  const statusTagType = useMemo(() => {
    switch (status) {
      case 'empty': case 'unit-only': case 'name-only': return 'warning';
      case 'not-found': return 'danger';
      case 'found': return 'success';
      default: return 'default';
    }
  }, [status]);

  const statusText = useMemo(() => {
    switch (status) {
      case 'empty': return customPrompt || t('view.bothEmpty');
      case 'unit-only': return t('view.nameEmpty');
      case 'name-only': return t('view.unitEmpty');
      case 'not-found': return customPrompt || t('view.noRecord');
      case 'found': return `${t('view.status')}：${statusValue}`;
      case 'loading': return t('view.loading');
      default: return '';
    }
  }, [status, statusValue, customPrompt, t]);

  return (
    <main style={{ backgroundColor: bgColor, color: textColor }} className={classnames({ "main-config": isConfig, main: true })}>
      <div className="content">
        {/* Header */}
        <div className="header">
          <h2>{t('plugin.name')}</h2>
          {selectedBaseName && <span className="base-name">{selectedBaseName}</span>}
        </div>

        {/* View Mode: Status Display */}
        {isView && (
          <div className="status-area">
            <div className="status-card">
              <div className="status-icon">{statusIcon}</div>
              <div className="status-info">
                <div className="status-text">{statusText}</div>
                {unitFieldId && (
                  <div className="status-detail">
                    <IconBuilding size="small" />
                    <span>{config.unitFieldName || ""}</span>
                  </div>
                )}
                {nameFieldId && (
                  <div className="status-detail">
                    <IconUser size="small" />
                    <span>{config.nameFieldName || ""}</span>
                  </div>
                )}
              </div>
              <Tag color={statusTagType as any} size="large">{status}</Tag>
            </div>
          </div>
        )}
      </div>

      {/* Config Mode: Field Selectors */}
      {isConfig && (
        <div className="config-panel">
          <div className="config-form">
            <div className="form-item">
              <label className="label">{t('config.unitField')}</label>
              <Select
                value={unitFieldId}
                onChange={setUnitFieldId}
                placeholder={t('config.selectField')}
                showSearch
                style={{ width: '100%' }}
              >
                {fields.length > 0 ? fields.map(f => (
                  <Select.Option key={f.id} value={f.id}>{f.name}</Select.Option>
                )) : <Select.Option value="" disabled>{t('config.noField')}</Select.Option>}
              </Select>
            </div>
            <div className="form-item">
              <label className="label">{t('config.nameField')}</label>
              <Select
                value={nameFieldId}
                onChange={setNameFieldId}
                placeholder={t('config.selectField')}
                showSearch
                style={{ width: '100%' }}
              >
                {fields.length > 0 ? fields.map(f => (
                  <Select.Option key={f.id} value={f.id}>{f.name}</Select.Option>
                )) : <Select.Option value="" disabled>{t('config.noField')}</Select.Option>}
              </Select>
            </div>
            <div className="form-item">
              <label className="label">{t('config.statusField')}</label>
              <Select
                value={statusFieldId}
                onChange={setStatusFieldId}
                placeholder={t('config.selectField')}
                showSearch
                style={{ width: '100%' }}
              >
                {fields.length > 0 ? fields.map(f => (
                  <Select.Option key={f.id} value={f.id}>{f.name}</Select.Option>
                )) : <Select.Option value="" disabled>{t('config.noField')}</Select.Option>}
              </Select>
            </div>
            <div className="form-item">
              <label className="label">{t('config.customPrompt')}</label>
              <Input
                value={customPrompt}
                onChange={setCustomPrompt}
                placeholder={t('config.customPromptPlaceholder')}
              />
            </div>
          </div>
          <div className="config-footer">
            <Button type="primary" theme="solid" className="btn" onClick={saveConfig} block>
              确定
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}

export default App;
