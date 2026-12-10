/**
 * Abre la ventana de salida en la segunda pantalla usando la Window Management API
 * (Chrome/Edge). Si no está disponible o el permiso se niega, abre una ventana normal.
 */
interface ScreenDetailed extends Screen {
  availLeft: number;
  availTop: number;
  isPrimary: boolean;
  label: string;
}
interface ScreenDetails {
  screens: ScreenDetailed[];
  currentScreen: ScreenDetailed;
}
type WindowWithScreens = Window & { getScreenDetails?: () => Promise<ScreenDetails> };

export interface OutputScreen {
  label: string;
  isPrimary: boolean;
  width: number;
  height: number;
}

export async function listScreens(): Promise<OutputScreen[] | null> {
  const w = window as WindowWithScreens;
  if (!w.getScreenDetails) return null;
  try {
    const details = await w.getScreenDetails();
    return details.screens.map((s) => ({ label: s.label, isPrimary: s.isPrimary, width: s.width, height: s.height }));
  } catch {
    return null;
  }
}

export async function openOutputWindow(path = "/present"): Promise<{ window: Window | null; external: boolean }> {
  const w = window as WindowWithScreens;
  let features = "popup,width=1280,height=720";
  let external = false;
  if (w.getScreenDetails) {
    try {
      const details = await w.getScreenDetails();
      const target =
        details.screens.find((s) => !s.isPrimary && s !== details.currentScreen) ??
        details.screens.find((s) => s !== details.currentScreen);
      if (target) {
        features = `popup,left=${target.availLeft},top=${target.availTop},width=${target.availWidth},height=${target.availHeight}`;
        external = true;
      }
    } catch {
      // permiso denegado: ventana normal
    }
  }
  const win = window.open(path, path === "/present" ? "mediahub-output" : `mediahub-${path.replace(/\W/g, "")}`, features);
  return { window: win, external };
}
