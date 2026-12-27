import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import { env, mailOn } from "./env";

let transport: Transporter | undefined;

export type Mail = { to: string; subject: string; lines: string[]; button?: { label: string; url: string } };

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function mailBody({ lines, button }: Mail): { text: string; html: string } {
  const text = [...lines, ...(button ? [`${button.label}: ${button.url}`] : []), "Slate & Chalk"].join("\n\n");
  const html = `<div style="font-family:sans-serif;font-size:16px;line-height:1.5;color:#24231f;max-width:34em">
${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("\n")}
${button ? `<p><a href="${escapeHtml(button.url)}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#2f4a3c;color:#ffffff;text-decoration:none;font-weight:bold">${escapeHtml(button.label)}</a></p>\n<p style="color:#6b675c;font-size:14px">If the button doesn't work, copy this address: ${escapeHtml(button.url)}</p>` : ""}
<p style="color:#6b675c">Slate &amp; Chalk</p>
</div>`;
  return { text, html };
}

export async function sendMail(mail: Mail): Promise<boolean> {
  if (!mailOn()) return false;
  const e = env();
  const message = { from: e.MAIL_FROM ?? "Slate & Chalk <no-reply@localhost>", to: mail.to, subject: mail.subject.replace(/[\r\n]+/g, " "), ...mailBody(mail) };
  try {
    if (e.MAIL_DIR) {
      await mkdir(/*turbopackIgnore: true*/ e.MAIL_DIR, { recursive: true });
      await writeFile(/*turbopackIgnore: true*/ path.join(e.MAIL_DIR, `${Date.now()}-${randomUUID().slice(0, 8)}.json`), JSON.stringify(message, null, 2));
      return true;
    }
    transport ??= nodemailer.createTransport({ url: e.SMTP_URL!, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
    await transport.sendMail(message);
    return true;
  } catch (err) {
    console.error(`[mail] "${mail.subject}" could not be sent:`, (err as Error).message);
    return false;
  }
}
