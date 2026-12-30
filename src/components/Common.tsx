"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  X,
  Copy,
  Check,
  Download,
  Share2,
  MessageCircle,
  QrCode,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { link, download } from "@/lib/client";
import { whatsApp, type RecoveryDetails } from "@/lib/shared";
export function Notice({ text }: { text: string }) {
  return text ? (
    <p role="alert" className="notice">
      {text}
    </p>
  ) : null;
}
export function Modal({
  close,
  children,
  title,
}: {
  close: () => void;
  children: ReactNode;
  title: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal stack">
        <button aria-label="Close" onClick={close} className="icon close">
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
export function CopyButton({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  const [status, set] = useState("");
  return (
    <button
      className="link"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set("Copied");
        } catch {
          set("Select and copy the text above");
        }
        setTimeout(() => set(""), 2300);
      }}
    >
      {status ? <Check /> : <Copy />}
      {status || children}
    </button>
  );
}
export function RecoveryCode({
  code,
  slug,
  recoveryKey,
}: RecoveryDetails & { slug: string }) {
  return (
    <div className="secret">
      <h3>Private recovery code</h3>
      <p>
        Use this code in this browser. Download your private backup now for
        other devices or if you clear cookies.
      </p>
      <code>{code}</code>
      <div className="line">
        <CopyButton value={code}>Copy code</CopyButton>
        <button
          className="link"
          onClick={() =>
            download(
              "data:text/plain;charset=utf-8," +
                encodeURIComponent(
                  "Memora • Keep private. Anyone with this file can manage your jar.\nOpen this private link, then enter the code below.\n" +
                    location.origin +
                    "/recover#backup=" +
                    recoveryKey +
                    "\nRecovery code\n" +
                    code +
                    "\nPublic jar\n" +
                    link(slug),
                ),
              "Memora-private.txt",
            )
          }
        >
          <Download />
          Download backup
        </button>
      </div>
    </div>
  );
}
export function Share({
  slug,
  person,
}: {
  slug: string;
  person?: { name: string; token: string; phone: string };
}) {
  const [qr, set] = useState(false),
    [note, notify] = useState("");
  const url = link(slug, person?.token);
  const text = person
    ? `Hey ${person.name}!\n\nI made a little New Year surprise just for you. There’s a memory waiting in my Memora.\n\n${url}\n\nHappy New Year!`
    : "Come open my New Year memory jar and leave a wish in my sky.\n" + url;
  return (
    <div className="sharing">
      <p>{person ? "Private invitation for " + person.name : "Public link"}</p>
      <input
        aria-label={person ? "Private invitation" : "Public link"}
        value={url}
        readOnly
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="line">
        <CopyButton value={url}>Copy link</CopyButton>
        <a
          target="_blank"
          rel="noreferrer"
          className="link"
          href={whatsApp(text, person?.phone)}
        >
          <MessageCircle />
          WhatsApp
        </a>
        <button
          className="link"
          onClick={async () => {
            try {
              if (navigator.share) await navigator.share({ text });
              else {
                await navigator.clipboard.writeText(text);
                notify("Invitation copied. Paste it into your message.");
              }
            } catch {
              notify("Sharing cancelled. You can copy the link instead.");
            }
          }}
        >
          <Share2 />
          Share
        </button>
        {!person && (
          <button className="link" aria-expanded={qr} onClick={() => set(!qr)}>
            <QrCode />
            QR code
          </button>
        )}
      </div>
      {note && <small role="status">{note}</small>}
      {qr && (
        <QRCodeSVG
          title="Public Memora link"
          value={url}
          size={164}
          marginSize={3}
          className="mx-auto"
        />
      )}
    </div>
  );
}
