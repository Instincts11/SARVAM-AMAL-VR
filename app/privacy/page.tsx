import type { Metadata } from "next";
import Link from "next/link";
import { Contact, Legal, SarvamKeeps } from "@/features/legal";
import { NOTICE_VERSION } from "@/lib/content";

export const metadata: Metadata = { title: "Privacy notice", description: "What SAKSHAM collects, why, who receives it, and how to take your agreement back." };

export default function Page() {
  return (
    <Legal title="Privacy notice" version={NOTICE_VERSION} lead="What SAKSHAM collects, why, who receives it, and how to change your mind." sections={[
      ["What is collected, and why", <ul key="a">
        <li><b>What you ask for and answer</b>, to understand the job and do it.</li>
        <li><b>Your voice</b>, to write down what you said. SAKSHAM keeps the words and not the recording.</li>
        <li><b>Documents you attach</b>, to read them. SAKSHAM keeps the text and not the original file.</li>
        <li><b>Name, business, address and GSTIN</b>, if you give them, to put on your documents.</li>
        <li><b>Email and password</b>, if you create an account, to let you back in. The password is stored only as a hash.</li>
        <li><b>A record of what was done</b>, so that you can check it. It does not repeat what you wrote.</li>
      </ul>],
      ["Who receives it", <div key="b" className="space-y-3">
        <p>Sarvam AI receives your requests, recordings, attached documents and the details a draft needs. It is the only company SAKSHAM sends your content to. When you use Research, Sarvam’s agent searches the web with your question.</p>
        <SarvamKeeps />
        <p>The companies that host this site and its database store data for it. SAKSHAM shows no advertising, sells no data and does not train a model with yours.</p>
      </div>],
      ["How long it is kept", <ul key="c">
        <li>Guest accounts are removed with everything in them after 14 days.</li>
        <li>Conversations stay until you delete them, or for the time you choose in Settings.</li>
        <li>Each piece of work keeps its request, details and files until you delete it from its full record, or delete your account.</li>
      </ul>],
      ["Your choices", <ul key="d">
        <li><b>Take your agreement back</b> on the <Link className="link" href="/compliance">Privacy page</Link> at any time. From then on nothing more is sent to Sarvam. What was already done stays until you delete it.</li>
        <li><b>Get a copy</b> of everything, in <Link className="link" href="/settings#your-data">Settings</Link>.</li>
        <li><b>Correct</b> your details in Settings.</li>
        <li><b>Delete</b> a conversation, a document, a piece of work or the whole account. A deleted record leaves the database at once. Backups held by the hosting company can last a little longer.</li>
      </ul>],
      ["Numbers to leave out", <p key="e">SAKSHAM does not need Aadhaar, PAN or card numbers. If you type one, it stops and asks before anything is sent, and offers to hide all but the last four characters. It cannot do this for a recording or a document, because Sarvam has to read those first.</p>],
      ["Other people’s details", <p key="f">A customer’s name or a colleague’s words belong to them too. Give only what the work needs, and share the result only with people who should see it.</p>],
      ["Age", <p key="g">SAKSHAM is for people aged 18 or older. Indian law asks for a parent’s verified consent before a child’s data is used, and SAKSHAM cannot verify that.</p>],
      ["Cookies", <p key="h">One cookie keeps you signed in. There are no advertising or tracking cookies.</p>],
      ["Questions and complaints", <div key="i" className="space-y-3"><Contact /><p>If the answer does not settle it, you can complain to the Data Protection Board of India.</p></div>],
      ["If this changes", <p key="j">When this notice changes what is collected, why, or who receives it, you are asked again before anything more is sent.</p>],
    ]} />
  );
}
