import { call } from "../api";
import type { ConverterConfig, ConverterState, Inspection, Preset, ToolStatus } from "./types";

export const CONVERTER_STATE_EVENT = "converter://state";
export const CONVERTER_FILES_EVENT = "converter://files";
export const CONVERTER_READY_EVENT = "converter://ready";
export const CONVERTER_PING_EVENT = "converter://ping";

export const converterApi = {
  inspect: (paths: string[]) => call<Inspection>("converter_inspect", { paths }),
  estimate: (paths: string[], preset: Preset) => call<string | null>("converter_estimate", { paths, preset }),
  start: (paths: string[], preset: Preset) => call<number>("converter_start", { paths, preset }),
  cancel: () => call<void>("converter_cancel"),
  state: () => call<ConverterState>("converter_state"),
  dismiss: () => call<void>("converter_dismiss"),
  undo: () => call<void>("converter_undo"),
  reveal: (path: string) => call<void>("converter_reveal", { path }),
  copy: (paths: string[]) => call<void>("converter_copy", { paths }),
  copyError: () => call<void>("converter_copy_error"),
  openLog: () => call<void>("converter_open_log"),
  config: () => call<ConverterConfig>("converter_config"),
  setConfig: (config: ConverterConfig) => call<ConverterConfig>("converter_set_config", { config }),
  presetsExport: () => call<string>("converter_presets_export"),
  presetsImport: (text: string) => call<Preset[]>("converter_presets_import", { text }),
  restorePresets: () => call<Preset[]>("converter_restore_presets"),
  tools: () => call<ToolStatus[]>("converter_tools"),
  installTool: (id: string) => call<void>("converter_install_tool", { id }),
  importSelection: () => call<string[]>("converter_import_selection"),
  importClipboard: () => call<string[]>("converter_import_clipboard"),
  setActive: (active: boolean) => call<void>("converter_set_active", { active }),
  browse: () => call<string[] | null>("plugin:dialog|open", { options: { multiple: true } }),
};
