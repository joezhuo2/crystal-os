import { call } from "@/modules/taskbar/api";
import type { ConverterConfig, Preset, ToolStatus } from "./types";

export const converterApi = {
  config: () => call<ConverterConfig>("converter_config"),
  setConfig: (config: ConverterConfig) => call<ConverterConfig>("converter_set_config", { config }),
  presetsExport: () => call<string>("converter_presets_export"),
  presetsImport: (text: string) => call<Preset[]>("converter_presets_import", { text }),
  restorePresets: () => call<Preset[]>("converter_restore_presets"),
  tools: () => call<ToolStatus[]>("converter_tools"),
  installTool: (id: string) => call<void>("converter_install_tool", { id }),
};
