// notify("The file was saved.", { kind: "success" }) shows a short message in the corner. Errors stay until closed.
export type NoticeKind = "info" | "success" | "warning" | "error";
interface Toast extends HTMLElement { create(text: string, options: object): Promise<HTMLElement> | HTMLElement }

const LOOKS = {
  info: { variant: "brand", icon: "circle-info" },
  success: { variant: "success", icon: "circle-check" },
  warning: { variant: "warning", icon: "triangle-exclamation" },
  error: { variant: "danger", icon: "circle-xmark" },
};
let toast: Toast | undefined;

export async function notify(text: string, { kind = "info", duration = kind === "error" ? 0 : 5000 }:
  { kind?: NoticeKind; duration?: number } = {}): Promise<void> {
  if (!toast?.isConnected) {
    toast = document.createElement("wa-toast") as Toast;
    toast.setAttribute("placement", "bottom-end");
    document.body.append(toast);
  }
  await customElements.whenDefined("wa-toast");
  await toast.create(text, { ...LOOKS[kind], duration });
}
