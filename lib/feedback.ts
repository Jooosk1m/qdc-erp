export function notify(message:string) {
  window.dispatchEvent(new CustomEvent("erp-notice",{detail:message}));
}

export function confirmChange(message:string, action:string): Promise<boolean> {
  return new Promise(resolve=>window.dispatchEvent(new CustomEvent("erp-confirm",{detail:{message,action,resolve}})));
}
