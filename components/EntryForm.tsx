"use client";

import { useEffect, useRef, useState, type FormHTMLAttributes } from "react";
import { confirmChange } from "@/lib/feedback";

export default function EntryForm({children,...props}:FormHTMLAttributes<HTMLFormElement>) {
  const ref=useRef<HTMLFormElement>(null);
  const dirty=useRef(false);
  const [invalid,setInvalid]=useState<{control:HTMLElement;message:string}|null>(null);
  useEffect(()=>{
    const form=ref.current;
    if(!form) return;
    let pending=false;
    const dialog=form.closest("dialog");
    function unload(e:BeforeUnloadEvent){if(dirty.current){e.preventDefault();e.returnValue="";}}
    async function discard(proceed:()=>void){
      if(pending) return;
      pending=true;
      const yes=await confirmChange("Your edits have not been saved.","Discard edits");
      pending=false;
      if(yes && form?.isConnected){dirty.current=false;proceed();}
    }
    function leave(e:MouseEvent) {
      if(!dirty.current || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const source=e.target as HTMLElement;
      const target=source===dialog?dialog:source.closest<HTMLElement>("a,button,[data-discard]");
      if(!target || target.closest('[data-confirmation]')) return;
      const link=target instanceof HTMLAnchorElement && !target.hash && target.target!=="_blank";
      const dismiss=(target.hasAttribute("data-discard") && (!dialog || target.closest("dialog")===dialog)) || target===dialog;
      if(target.closest("dialog")?.querySelector("[data-confirmation]")) return;
      if(!link && !dismiss) return;
      e.preventDefault();e.stopImmediatePropagation();void discard(()=>target.click());
    }
    function cancel(e:Event){if(dirty.current){e.preventDefault();void discard(()=>dialog?.close());}}
    window.addEventListener("beforeunload",unload);
    document.addEventListener("click",leave,true);
    dialog?.addEventListener("cancel",cancel);
    return ()=>{window.removeEventListener("beforeunload",unload);document.removeEventListener("click",leave,true);dialog?.removeEventListener("cancel",cancel);};
  },[]);
  return <form {...props} ref={ref} onChangeCapture={e=>{dirty.current=true;if(invalid?.control===e.target)setInvalid(null);}}
    onClickCapture={e=>{if((e.target as Element).closest("[data-edits]")) dirty.current=true;}}
    onInvalidCapture={e=>{
      const control=e.target;
      if(control instanceof HTMLInputElement||control instanceof HTMLTextAreaElement||control instanceof HTMLSelectElement){
        if(control.form?.querySelector(":invalid")===control){
          const field=control.labels?.[0]?.textContent?.trim().split("\n")[0] || control.getAttribute("aria-label") || "Field";
          setInvalid({control,message:`${field}: ${control.validationMessage}`});
        }
      }
    }}>
    {children}
    {invalid && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-clay">{invalid.message}</p>}
  </form>;
}
