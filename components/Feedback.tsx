"use client";
import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import Modal from "./inventory/Modal";
import { btnDanger,btnSecondary } from "./ui";

type Confirmation={message:string;action:string;resolve:(answer:boolean)=>void};
export default function Feedback() {
  const [notice,setNotice]=useState("");
  const [confirmation,setConfirmation]=useState<Confirmation|null>(null);
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>;
    function announce(event:Event) { clearTimeout(timer);setNotice((event as CustomEvent<string>).detail);timer=setTimeout(()=>setNotice(""),5500); }
    function confirm(event:Event) {setConfirmation((event as CustomEvent<Confirmation>).detail);}
    window.addEventListener("erp-notice",announce);window.addEventListener("erp-confirm",confirm);
    return ()=>{clearTimeout(timer);window.removeEventListener("erp-notice",announce);window.removeEventListener("erp-confirm",confirm);};
  },[]);
  function answer(value:boolean){confirmation?.resolve(value);setConfirmation(null);}
  return <>
    <div role="status" className="no-print pointer-events-none fixed bottom-5 right-4 z-50 max-w-[calc(100%-2rem)]">
      {notice && <div className="pointer-events-auto flex items-center gap-3 rounded-lg bg-shell px-4 text-shell-ink shadow-lg"><Check size={17}/>{notice}<button aria-label="Dismiss notification" onClick={()=>setNotice("")}><X size={16}/></button></div>}
    </div>
    {confirmation && <Modal title={confirmation.action} onClose={()=>answer(false)}><p>{confirmation.message}</p><div data-confirmation className="mt-5 flex justify-end gap-2">
      <button data-initial-focus autoFocus onClick={()=>answer(false)} className={btnSecondary}>Go back</button><button onClick={()=>answer(true)} className={btnDanger}>{confirmation.action}</button>
    </div></Modal>}
  </>;
}
