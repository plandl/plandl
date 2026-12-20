// "@plandl/viewer/internal": the viewer's parts, for plandl.org's front-page playground, which is released with this
// package. It changes in any release; outside this repo use "@plandl/viewer".
export { PlanStage, figureStage, setThreeSource } from "./stage.js";
export type { StageParts, StageView, ThreeSource, Viewer3DModule } from "./stage.js";
export { connectUnitsButtons, planControls, showUnits } from "./controls.js";
export type { PlanControls } from "./controls.js";
export { controlsMarkup, createControls } from "./controls-template.js";
export type { ControlsChoice, PlaygroundChoice } from "./controls-template.js";
export { gridPreference, setGridPreference } from "./grid-preference.js";
export { issuesPreference, setIssuesPreference } from "./issues-preference.js";
export { onUnitsChange, setUnitsPreference, unitsPreference } from "./units-preference.js";
export { syncStoreyPicker } from "./storey-picker.js";
export { connectOptionsMenu, isDefaultSelection, optionLabel, optionSections, selectionFor, toggledSelection } from "./option-picker.js";
export type { OptionChoice, OptionSection, OptionsControls } from "./option-picker.js";
export { useStorage, viewerStorage } from "./storage.js";
export { diagnosticText } from "./diagnostic-text.js";
export { elementAt, jsonValueRange } from "./pick.js";
export type { PickedElement } from "./pick.js";
