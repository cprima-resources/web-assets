const LOOKS = {
    info: { variant: "brand", icon: "circle-info" },
    success: { variant: "success", icon: "circle-check" },
    warning: { variant: "warning", icon: "triangle-exclamation" },
    error: { variant: "danger", icon: "circle-xmark" },
};
let toast;
export async function notify(text, { kind = "info", duration = kind === "error" ? 0 : 5000 } = {}) {
    if (!toast?.isConnected) {
        toast = document.createElement("wa-toast");
        toast.setAttribute("placement", "bottom-end");
        document.body.append(toast);
    }
    await customElements.whenDefined("wa-toast");
    await toast.create(text, { ...LOOKS[kind], duration });
}
