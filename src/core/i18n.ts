import type { Locale } from './types';

export interface Strings {
  readonly appTitle: string;
  readonly openPhoto: string;
  readonly exportPhoto: string;
  readonly splitCompare: string;
  readonly resetAll: string;
  readonly virtualCopy: string;
  readonly aiColorist: string;
  readonly presetsTab: string;
  readonly historyTab: string;
  readonly copiesExifTab: string;
  readonly savePreset: string;
  readonly presetNamePlaceholder: string;
  readonly importPreset: string;
  readonly exportXmp: string;
  readonly exportJson: string;
  readonly histogramTitle: string;
  readonly shadowsClip: string;
  readonly highlightsClip: string;
  readonly meanLuma: string;
  readonly sectionLight: string;
  readonly sectionColor: string;
  readonly sectionToneCurve: string;
  readonly sectionDetail: string;
  readonly exposure: string;
  readonly contrast: string;
  readonly highlights: string;
  readonly shadows: string;
  readonly temperature: string;
  readonly tint: string;
  readonly vibrance: string;
  readonly saturation: string;
  readonly clarity: string;
  readonly grain: string;
  readonly vignette: string;
  readonly curveBlacks: string;
  readonly curveMidtones: string;
  readonly curveWhites: string;
  readonly beforeLabel: string;
  readonly afterLabel: string;
  readonly dropPhotoHint: string;
  readonly masterCopy: string;
  readonly newVirtualCopy: string;
  readonly exifMetadata: string;
  readonly filmstripLabel: string;
  readonly aiDrawerTitle: string;
  readonly aiDrawerSubtitle: string;
  readonly aiBriefLabel: string;
  readonly aiBriefPlaceholder: string;
  readonly aiSampleBtn: string;
  readonly aiGenerateBtn: string;
  readonly aiGeneratingBtn: string;
  readonly aiCancelBtn: string;
  readonly aiApplyBtn: string;
  readonly aiAppliedNotice: string;
  readonly aiEmptyBriefError: string;
  readonly aiNotesHeading: string;
  readonly aiParamsHeading: string;
  readonly aiNoticeFooter: string;
  readonly exportPng: string;
  readonly exportJpeg: string;
  readonly deletePreset: string;
  readonly darkroomTheme: string;
  readonly lightTheme: string;
}

const EN_STRINGS: Strings = {
  appTitle: 'RapidRAW',
  openPhoto: 'Open Photo',
  exportPhoto: 'Export',
  splitCompare: 'Split Compare',
  resetAll: 'Reset',
  virtualCopy: 'Virtual Copy',
  aiColorist: 'AI Colorist',
  presetsTab: 'Presets',
  historyTab: 'History',
  copiesExifTab: 'Copies & EXIF',
  savePreset: 'Save Current Look',
  presetNamePlaceholder: 'Preset name...',
  importPreset: 'Import .xmp / .json',
  exportXmp: 'Export .xmp',
  exportJson: 'Export JSON',
  histogramTitle: 'RGB Histogram',
  shadowsClip: 'Shadows',
  highlightsClip: 'Highlights',
  meanLuma: 'Mean',
  sectionLight: 'Light',
  sectionColor: 'Color',
  sectionToneCurve: '3-Point Tone Curve',
  sectionDetail: 'Detail & Effects',
  exposure: 'Exposure',
  contrast: 'Contrast',
  highlights: 'Highlights',
  shadows: 'Shadows',
  temperature: 'Temperature',
  tint: 'Tint',
  vibrance: 'Vibrance',
  saturation: 'Saturation',
  clarity: 'Clarity / Sharpen',
  grain: 'Film Grain',
  vignette: 'Vignette',
  curveBlacks: 'Blacks',
  curveMidtones: 'Midtones',
  curveWhites: 'Whites',
  beforeLabel: 'BEFORE',
  afterLabel: 'AFTER',
  dropPhotoHint: 'Drop PNG / JPEG / WebP anywhere on the canvas to develop locally',
  masterCopy: 'Master Negative',
  newVirtualCopy: 'Create Virtual Copy',
  exifMetadata: 'EXIF & Lens Metadata',
  filmstripLabel: 'Filmstrip',
  aiDrawerTitle: 'AI Darkroom Colorist',
  aiDrawerSubtitle:
    'Describe a film stock, cinematic mood, or editorial grade to generate live non-destructive develop parameters.',
  aiBriefLabel: 'Look / Mood Brief',
  aiBriefPlaceholder:
    'e.g. Moody Nordic twilight with lifted teal shadows, warm amber highlights, gentle contrast, and subtle 35mm grain...',
  aiSampleBtn: 'Load Sample Brief',
  aiGenerateBtn: 'Generate Look',
  aiGeneratingBtn: 'Grading...',
  aiCancelBtn: 'Stop',
  aiApplyBtn: 'Apply Look & Save Preset',
  aiAppliedNotice: 'Look applied to canvas and saved to Presets.',
  aiEmptyBriefError: 'Enter a visual look or mood brief before generating.',
  aiNotesHeading: 'Colorist Notes',
  aiParamsHeading: 'Generated Grade',
  aiNoticeFooter:
    'Powered on demand via Nimi Runtime (darkroom_colorist). Only your text brief and aggregate EXIF/histogram stats are sent—never raw image pixels.',
  exportPng: 'PNG (Lossless)',
  exportJpeg: 'JPEG (92%)',
  deletePreset: 'Remove preset',
  darkroomTheme: 'Darkroom',
  lightTheme: 'Proof Light',
};

const ZH_STRINGS: Strings = {
  appTitle: 'RapidRAW',
  openPhoto: '打开照片',
  exportPhoto: '导出',
  splitCompare: '分屏对比',
  resetAll: '重置',
  virtualCopy: '虚拟副本',
  aiColorist: 'AI 调色师',
  presetsTab: '预设',
  historyTab: '历史',
  copiesExifTab: '副本与 EXIF',
  savePreset: '保存当前风格',
  presetNamePlaceholder: '预设名称...',
  importPreset: '导入 .xmp / .json',
  exportXmp: '导出 .xmp',
  exportJson: '导出 JSON',
  histogramTitle: 'RGB 直方图',
  shadowsClip: '暗部溢出',
  highlightsClip: '高光溢出',
  meanLuma: '平均亮度',
  sectionLight: '光影',
  sectionColor: '色彩',
  sectionToneCurve: '三点色调曲线',
  sectionDetail: '细节与质感',
  exposure: '曝光',
  contrast: '对比度',
  highlights: '高光',
  shadows: '阴影',
  temperature: '色温',
  tint: '色调',
  vibrance: '自然饱和度',
  saturation: '饱和度',
  clarity: '清晰度 / 锐化',
  grain: '胶片颗粒',
  vignette: '暗角',
  curveBlacks: '黑场',
  curveMidtones: '中间调',
  curveWhites: '白场',
  beforeLabel: '原图',
  afterLabel: '显影后',
  dropPhotoHint: '拖放本地 PNG / JPEG / WebP 照片到画布即可实时显影',
  masterCopy: '原始底片',
  newVirtualCopy: '新建虚拟副本',
  exifMetadata: 'EXIF 与镜头参数',
  filmstripLabel: '胶片卷带',
  aiDrawerTitle: 'AI 暗房调色师',
  aiDrawerSubtitle:
    '输入电影色调、胶片质感或风格描述，实时生成结构化非破坏性暗房显影参数并一键保存预设。',
  aiBriefLabel: '视觉风格描述',
  aiBriefPlaceholder:
    '例如：北欧暮色电影感，柔和青绿暗部抬升、温暖琥珀高光、轻度对比与细腻 35mm 胶片颗粒……',
  aiSampleBtn: '填入示例风格',
  aiGenerateBtn: '生成调色方案',
  aiGeneratingBtn: '调色生成中...',
  aiCancelBtn: '停止',
  aiApplyBtn: '应用风格并保存预设',
  aiAppliedNotice: '已应用到实时画布并保存至预设库。',
  aiEmptyBriefError: '请先输入想要生成的视觉风格或情绪描述。',
  aiNotesHeading: '调色师说明',
  aiParamsHeading: '生成的显影参数',
  aiNoticeFooter:
    '按需调用 Nimi Runtime（darkroom_colorist）。仅发送文本风格描述与 EXIF/直方图统计摘要，绝不上传原始图像像素。',
  exportPng: 'PNG 无损导出',
  exportJpeg: 'JPEG (92%)',
  deletePreset: '删除预设',
  darkroomTheme: '暗房',
  lightTheme: '浅色校样',
};

export function getStrings(locale: Locale): Strings {
  return locale === 'zh' ? ZH_STRINGS : EN_STRINGS;
}
