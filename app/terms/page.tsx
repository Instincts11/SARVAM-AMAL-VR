import type { Metadata } from "next";
import Link from "next/link";
import { Contact, Legal } from "@/features/legal";
import { NOTICE_VERSION } from "@/lib/content";

export const metadata: Metadata = { title: "Terms of use", description: "What you can expect from SAKSHAM, and what it expects from you." };

export default function Page() {
  return (
    <Legal title="Terms of use" version={NOTICE_VERSION} lead="What you can expect from SAKSHAM, and what it expects from you." sections={[
      ["What it does", <p key="a">SAKSHAM prepares documents, plans, messages, tasks and reminders from what you give it. Nothing is made until you approve the plan, and nothing is sent to anyone for you.</p>],
      ["You decide", <p key="b">Drafts are written with AI and can be wrong. Read each one before you use it. You are responsible for what you send, sign or file.</p>],
      ["Not professional advice", <p key="c">The checks for GST and privacy point out common problems. They are not tax or legal advice, and passing them does not prove that a document is correct. Ask a professional when it matters.</p>],
      ["Invoices", <p key="d">SAKSHAM does not sign invoices, register them on the e-invoice portal or file returns. It uses one GST rate for each document, and it knows only the invoice numbers used inside SAKSHAM.</p>],
      ["Fair use", <ul key="e"><li>Be 18 or older.</li><li>Give only information you are allowed to use.</li><li>Record only your own voice for voice notes.</li><li>Do not use SAKSHAM to deceive anyone, to send unwanted messages, or to break the law.</li></ul>],
      ["Availability", <p key="f">There are limits on how much each person can use, and the service can stop or change. Keep your own copy of files you need. You can download everything in Settings.</p>],
      ["Your data", <p key="g">The <Link className="link" href="/privacy">privacy notice</Link> explains what is collected and how to take your agreement back.</p>],
      ["Who runs this site", <div key="h" className="space-y-3"><Contact /></div>],
    ]} />
  );
}
