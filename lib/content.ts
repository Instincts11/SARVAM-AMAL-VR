/**
 * Longer copy, kept in one place. Every claim here describes something the code does.
 * Run `npm run strings` after changing text shown inside the app, so Sarvam can translate it.
 */

/** Must match NOTICE_VERSION in backend/app/compliance.py. A test compares them. */
export const NOTICE_VERSION = "2027-01-01";

export type Job = { key: string; name: string; ask: string; about: string; get: string[]; checks: string[] };

export const JOBS: Job[] = [
  {
    key: "quotation", name: "Quotation", ask: "Make a quotation for twenty office chairs",
    about: "Send a customer a clear price without opening a spreadsheet. You give the items, the prices and the GST rate. SAKSHAM works out each line, the tax and the total.",
    get: ["A PDF ready to share", "A spreadsheet with live formulas"],
    checks: ["Line totals, GST and the grand total are worked out again", "The PDF is opened and the prices are looked up inside it"],
  },
  {
    key: "study_plan", name: "Study plan", ask: "Create a study plan for my exams",
    about: "Turn an exam date into a timetable you can follow. Your most important subjects get more time, and no day goes over the hours you said you have.",
    get: ["A dated timetable in PDF and Excel", "Tasks for the first week and each weekly goal", "Reminders for the first week"],
    checks: ["Every subject is included", "No day goes over your hours", "The plan finishes by your target date"],
  },
  {
    key: "invoice", name: "Invoice", ask: "Prepare an invoice for the website work",
    about: "Bill for finished work with the right number, tax and due date. The totals come from code, not from a language model.",
    get: ["A numbered PDF invoice", "A spreadsheet with live formulas"],
    checks: ["Totals are worked out again", "The PDF is opened and read back"],
  },
  {
    key: "proposal", name: "Client proposal", ask: "Prepare a project proposal for my website client",
    about: "Explain what you will do, when, and for how much. The proposal is written only from the details you give, and a second model looks for promises you never made.",
    get: ["A PDF to send", "A Word document you can edit"],
    checks: ["Figures you did not give are marked for you to confirm", "A different model reviews the draft"],
  },
  {
    key: "meeting_summary", name: "Meeting summary", ask: "Summarise my meeting notes and list the follow-ups",
    about: "Paste or speak rough notes and get proper minutes: a summary, the decisions and the open questions. An owner or a date appears only if your notes name one.",
    get: ["Minutes in Word and PDF", "Follow-ups added to your tasks"],
    checks: ["Every action is saved as a task", "The finished files are opened to make sure they work"],
  },
  {
    key: "lesson_plan", name: "Lesson plan", ask: "Prepare a lesson plan on photosynthesis",
    about: "Get a full lesson to review before class: goals, materials, a sequence of activities, an exercise, and questions to check understanding.",
    get: ["A PDF to print", "A Word document you can edit"],
    checks: ["A different model reviews the draft", "The finished files are opened to make sure they work"],
  },
  {
    key: "message_draft", name: "Message or email", ask: "Draft a follow-up message to a customer",
    about: "Say what you want to tell someone and choose a tone: friendly, formal, or firm but polite. You read it, copy it and send it yourself.",
    get: ["A message you can copy", "A Word document, if you want one"],
    checks: ["Facts you did not supply are left out or marked"],
  },
  {
    key: "action_plan", name: "Work plan and checklist", ask: "Organise my work for this season",
    about: "List the activities for a season, an event or a project, with a start and a finish date. SAKSHAM spreads them out in order.",
    get: ["A dated checklist in PDF and Excel", "A task for each activity"],
    checks: ["Every activity is included", "The last one ends by your finish date"],
  },
  {
    key: "document", name: "Document or report", ask: "Write a short report from my information",
    about: "Turn loose information into a clear, organised document. Only what you provide is used, so it says nothing you would have to take back.",
    get: ["A PDF to share", "A Word document you can edit"],
    checks: ["A different model reviews the draft", "The finished files are opened to make sure they work"],
  },
  {
    key: "reminder", name: "Reminder", ask: "Remind me to call the supplier tomorrow at ten",
    about: "Say what to remember and when. The reminder appears inside SAKSHAM, with a task beside it if you want one.",
    get: ["A reminder at the time you chose", "A task in your list"],
    checks: ["The reminder is read back from the database"],
  },
];
export const jobOf = (key: string) => JOBS.find((j) => j.key === key);

export const STAGES = [
  { name: "Ask", short: "Speak or type, in your language.", long: "Press the microphone and talk the way you would to a colleague. You can mix languages, attach a PDF or a photo, or simply type. Saaras writes down what you said and works out which language it was, and you can correct the words before you send them." },
  { name: "Understand", short: "Each fact is tied to the words you used.", long: "Sarvam 105B works out which job you need and pulls out the details. For each one it must quote the words that prove it. Ordinary code then checks that the quote is really in your request. If it is not, the detail is thrown away." },
  { name: "Clarify", short: "A missing price becomes a question, not a guess.", long: "Every job knows what it cannot do without. If a quotation has no price, you are asked for it, in your language. Small choices, such as how long an offer is valid, are shown as assumptions you can change." },
  { name: "Plan", short: "See every step and change what you like.", long: "Before anything is made you see the steps, the files and, for money, the exact total. You can switch off optional steps, correct a detail or cancel." },
  { name: "Execute", short: "Work starts only when you approve.", long: "Each step runs a specific tool: calculate totals, build a timetable, write a draft, add tasks, set reminders, create a file. You can watch each one finish. If one fails, the finished steps are kept, and you can try again from there." },
  { name: "Verify", short: "Files are opened and totals worked out again.", long: "SAKSHAM opens the files it made, looks for your prices and the total inside the PDF, and reads your tasks back from the database. The task is marked finished only when every check passes." },
];

export const PRODUCTS = [
  { name: "Saaras", model: "saaras:v4", job: "Listens", text: "Turns speech into text, detects the language and copes with mixed speech. If it is not sure which language it heard, you are asked to check the words." },
  { name: "Sarvam 105B", model: "sarvam-105b", job: "Understands and writes", text: "Works out which job you need, quotes the words behind each fact, and writes drafts from your details." },
  { name: "Sarvam Prism", model: "sarvam-prism", job: "Gives a second opinion", text: "Reads the same request separately and says how likely each kind of job is. If the two readers disagree, its vote decides. Later it judges whether the finished work does what you asked." },
  { name: "Token Factory", model: "deepseekv4.1-flash-1017", job: "Reads again and reviews", text: "Reads every request alongside Sarvam 105B, so a detail one model misses the other can supply. It also checks each draft for claims you did not make, and steps in when 105B is overloaded." },
  { name: "Mayura / Sarvam Translate", model: "mayura:v1", job: "Translates", text: "Puts questions, plans and document labels into your language, in a formal, everyday or English-mixed style. Sarvam Translate also puts this whole interface into your language. If a translation changes a figure, it is thrown away." },
  { name: "Bulbul", model: "bulbul:v4-flash", job: "Speaks", text: "Reads replies aloud, with a voice made for each language. You choose the speed." },
  { name: "Dictate", model: "dictate", job: "Takes notes", text: "Tidies longer speech, such as meeting notes. It removes false starts and keeps what you meant." },
  { name: "Document AI", model: "sarvam-vision-v1", job: "Reads documents", text: "Reads text from PDFs and photos. Facts found this way are marked for you to check, because scans can be misread." },
  { name: "Content Studio", model: "dubbing", job: "Speaks as you", text: "Turns one voice note into the same words in another language, in your own voice, with the text beside it." },
  { name: "Cowork", model: "managed-agent", job: "Looks things up", text: "A hosted agent searches the web. A point is kept only if its quote is really on the page it names." },
  { name: "Voice Agents", model: "voice-agent", job: "Talks it through", text: "A live talk for days when you cannot find the words. What you said becomes a request you can send." },
];
/** Voice Agents needs its own agent and key, so it is shown only where the server has them. */
export const ALWAYS = PRODUCTS.filter((p) => p.name !== "Voice Agents");

/** One ordinary Tuesday. `tone` darkens as the day goes on. */
export const PEOPLE = [
  { who: "Shopkeeper", time: "09:40", tone: "chalk", title: "The price, before the customer calls someone else", ask: "Make a quotation for twenty office chairs", story: "A customer wants a price today. The shop is busy and the last quotation is somewhere on an old laptop. Say what they want between two customers. SAKSHAM asks for the price and the GST rate, shows the total, and makes a PDF you can share.", jobs: ["quotation", "invoice", "message_draft"] },
  { who: "Student", time: "22:10", tone: "obsidian", title: "A timetable that fits the days you have", ask: "Create a realistic study schedule for my exams", story: "Six weeks, three subjects and no plan. Give your exam date, your subjects in order of importance, and the hours you can manage. The first sessions and a goal for each week become tasks, and the first week has reminders.", jobs: ["study_plan", "document", "reminder"] },
  { who: "Freelancer", time: "14:05", tone: "stone", title: "A proposal while the conversation is still warm", ask: "Prepare a project proposal for my website client", story: "The call went well, and now the client is waiting for something in writing. Describe the work, what you will hand over, the price and the timeline. You get a proposal to send and a Word copy to adjust.", jobs: ["proposal", "invoice", "message_draft"] },
  { who: "Teacher", time: "20:30", tone: "lift", title: "Tomorrow’s lesson, ready tonight", ask: "Prepare a lesson plan on photosynthesis", story: "Give the topic, the class and the length of the period. You get goals, materials, activities and questions to review, change and print. You decide what is taught.", jobs: ["lesson_plan", "document", "meeting_summary"] },
  { who: "Farmer", time: "06:15", tone: "lime", title: "The whole season on one page", ask: "Organise my work for this season", story: "Sowing, weeding, irrigation and harvest usually live in one person’s head. Say the activities and the dates in your own language. You get a checklist to print and a task for each activity. The activities and dates are yours; SAKSHAM does not give farming advice.", jobs: ["action_plan", "reminder", "quotation"] },
  { who: "Office employee", time: "11:20", tone: "pale", title: "Minutes that lead to something", ask: "Summarise my meeting notes and list the follow-ups", story: "Speak your notes on the way back to your desk. You get tidy minutes, and the follow-ups go straight into your task list, where they are harder to forget.", jobs: ["meeting_summary", "message_draft", "document"] },
  { who: "Entrepreneur", time: "17:45", tone: "sage", title: "One place for the work around the work", ask: "Draft a follow-up message to a customer", story: "Quotations, follow-ups, plans and a report of what got done each week. Hand over the paperwork and keep the decisions. An automation can have the weekly report ready every Friday evening.", jobs: ["message_draft", "quotation", "action_plan"] },
].sort((a, b) => a.time.localeCompare(b.time));
export const slug = (who: string) => who.toLowerCase().replaceAll(" ", "-");
export const startWith = (ask: string) => `/workspace?q=${encodeURIComponent(ask)}`;

export const TRUST = [
  { title: "You approve first", text: "No task, reminder or file is created until you say yes. The plan lists every step, and you can switch off the optional ones.", more: "Approval is enforced on the server, not only by a button on the screen. A request to run a plan that is not waiting for approval is refused." },
  { title: "No invented figures", text: "A number that did not come from you is caught. In a quotation it becomes a question. In a proposal or a message it is marked for you to confirm.", more: "The check is ordinary code with no AI in it. It compares digits, Indian numerals and number words with the text you supplied." },
  { title: "Nothing leaves without you", text: "SAKSHAM has no access to your email, contacts or phone. It drafts messages, and you send them.", more: "Automations can add tasks, set reminders and make reports inside your account. They cannot contact anyone." },
  { title: "A record of everything", text: "Every finished task keeps its full history: what you asked, what was known and why, each step, each check and each request to Sarvam.", more: "The activity record keeps what happened and when. It does not store the contents of your messages or files." },
  { title: "Your work is yours alone", text: "Each request is tied to the person signed in. Nobody else can open your tasks, files or conversations.", more: "Asking for someone else’s work gives the same answer as asking for something that does not exist. Automated tests check this." },
  { title: "Leave whenever you like", text: "Delete a conversation, a document or your whole account at any time. Deleted means removed from the database.", more: "SAKSHAM never keeps original uploads, only the text read from them. Guest accounts are removed after 14 days." },
];

export const FAQ = [
  ["Do I need an account?", "No. Choose “Try it without an account” and start. If you create an account later, everything you made as a guest stays with you. Guest work is removed after 14 days."],
  ["Which languages can I use?", "English and all 22 scheduled languages of India, from Assamese to Urdu. You can speak or type in any of them, and the questions, plans and documents come back in the language you choose. Replies are read aloud in eleven; there is no Sarvam voice for the other twelve yet."],
  ["Can I mix languages?", "Yes. Many people say “quotation” in the middle of a Malayalam sentence. If you prefer replies that sound like that too, choose “Mixed with English words” in Settings."],
  ["What happens if it misunderstands me?", "Nothing is made until you approve. The “What I know” panel shows each detail beside the words it came from, so a mistake is easy to see. You can change a detail or edit your request and send it again."],
  ["Does it send messages or emails for me?", "No. It writes a draft for you to read, copy and send."],
  ["How do I know the total is right?", "Totals are worked out with decimal arithmetic in code, never by a language model. They are worked out a second time after the file is made, and the file is opened to make sure the figures are there."],
  ["Can it read my documents?", "Yes: PDFs, photos and text files up to 5 MB. Details found in a document are marked “please check”, because a scan can be misread."],
  ["What happens to my recordings?", "A recording is sent to Sarvam to be written down. SAKSHAM keeps the text and does not store the audio. How long Sarvam keeps it is explained in the privacy notice. A voice note you ask to hear in another language is made by Sarvam’s Content Studio, which keeps the finished note so that you can play it."],
] as const;

/** Ready-made automations. Choosing one fills in the builder. */
export const RECIPES = [
  { name: "Friday report", text: "A PDF of what you finished this week, ready when the week ends.", config: { trigger: { type: "weekly", time: "18:00", weekday: 4, date: null, contains: "" }, condition: { type: "always", count: 1 }, action: { type: "activity_report", title: "" } } },
  { name: "Morning catch-up", text: "A nudge at nine, but only on days when something is overdue.", config: { trigger: { type: "daily", time: "09:00", weekday: 0, date: null, contains: "" }, condition: { type: "overdue_at_least", count: 1 }, action: { type: "reminder", title: "Look at what is overdue" } } },
  { name: "Plan the week", text: "A task every Monday morning to choose what matters most.", config: { trigger: { type: "weekly", time: "08:30", weekday: 0, date: null, contains: "" }, condition: { type: "always", count: 1 }, action: { type: "create_task", title: "Choose three things to finish this week" } } },
  { name: "Too much on the list", text: "An evening reminder to drop or move something when ten or more tasks are open.", config: { trigger: { type: "daily", time: "19:00", weekday: 0, date: null, contains: "" }, condition: { type: "open_tasks_at_least", count: 10 }, action: { type: "reminder", title: "Move or drop a few tasks" } } },
  { name: "After a quotation", text: "When you finish a task about a quotation, add one to follow it up.", config: { trigger: { type: "task_done", time: "09:00", weekday: 0, date: null, contains: "quotation" }, condition: { type: "always", count: 1 }, action: { type: "create_task", title: "Follow up on the quotation" } } },
  { name: "Invoice check", text: "A question every Thursday, so that finished work gets billed.", config: { trigger: { type: "weekly", time: "17:00", weekday: 3, date: null, contains: "" }, condition: { type: "always", count: 1 }, action: { type: "reminder", title: "Is there any finished work to invoice?" } } },
];

/** Short guides at the foot of each page in the app. */
export const GUIDES = {
  dashboard: { title: "How a request becomes finished work", items: [
    ["Say it once", "Describe the result you want, such as “a quotation for twenty chairs”. You do not need special words."],
    ["Answer what is missing", "You are asked only for details the job cannot do without. Anything assumed is shown, and you can change it."],
    ["Approve the plan", "See each step and any total first. Nothing is created before you approve."],
    ["Get it checked", "Files are opened, totals are worked out again and tasks are read back before the job is marked finished."],
  ] },
  tasks: { title: "Getting more from your tasks", items: [
    ["Let a goal make the tasks", "Ask for a study plan or a work plan. The first days, weekly goals or activities arrive here with their dates already set."],
    ["Break big things down", "Use the plus button on a card to add a step under it. Steps stay linked to the task they belong to."],
    ["Keep the order", "Some tasks wait for another one to finish. A card tells you what comes before it."],
    ["See how it was made", "Tasks created by SAKSHAM link back to the full record of the request, the plan and the checks."],
  ] },
  automations: { title: "How automations behave", items: [
    ["Three parts", "Each one has a moment, an optional condition and one action. You can read it as a sentence before you save it."],
    ["Only inside SAKSHAM", "An automation can add a task, set a reminder or make a report. It never contacts anyone."],
    ["Test it first", "“Run once now” does the action straight away, so you can see the result before you rely on it."],
    ["Pause at any time", "Switch it off and it stops. Its history stays until you delete it."],
  ] },
  activity: { title: "Reading your activity", items: [
    ["What is recorded", "Requests, questions, approvals, each tool that ran, each check and each automation."],
    ["What is not", "The contents of your messages and files are not copied here. Open the full record to see them."],
    ["When something fails", "Filter by “Failed” and open the entry. Finished steps are kept, and you can try again from the full record."],
    ["A report of your week", "Set up the Friday report in Automations to get these figures as a PDF."],
  ] },
  templates: { title: "Good to know before you start", items: [
    ["No typing needed to begin", "A template goes straight to the questions, so it works even when you do not know how to phrase the request."],
    ["Answers in your language", "Questions and documents use the reply language in your settings."],
    ["Change your mind", "On the plan, choose “Change details” to go back to any answer."],
    ["Something not listed?", "Describe it in the workspace. If it is not a job SAKSHAM can do, it will tell you."],
  ] },
  sarvam: { title: "Why ten products and not one", items: [
    ["The writer does not mark its own work", "One model drafts and a different one reviews. A mistake has to get past both."],
    ["Probability, not confidence", "Prism gives a number for each possible answer. When it disagrees with the first reading, you are told."],
    ["Failures are counted too", "This page shows failed requests as well as successful ones. Safe requests are tried again with a growing pause."],
    ["Limits protect the credit", "There is a limit for each person every hour and for the whole site every day."],
  ] },
  research: { title: "How an answer earns its place", items: [
    ["The page has to say it", "Each point comes with a quote. Ordinary code looks for that quote in the page the agent read. If it is not there, the point is thrown away."],
    ["Figures are checked twice", "A rate, a date or a fee in a point must also be in its quote."],
    ["Open the source", "Pages can be out of date or wrong. Follow the link before you rely on a tax rate or a deadline."],
    ["Nothing is left behind", "Your question is deleted from Sarvam’s agent when the answer is saved here."],
  ] },
  voice: { title: "About your voice", items: [
    ["Only your own voice", "The note is spoken in a copy of the voice in the recording. Never record somebody else without asking them."],
    ["You send it", "Listen first, then download the note and share it yourself. SAKSHAM cannot message anyone."],
    ["Read before you share", "The words are written under each note, so you can check a name, a date or an amount."],
    ["Small daily limit", "Dubbing costs more than anything else here, so each person has a few notes a day."],
  ] },
  settings: { title: "What these settings change", items: [
    ["Screen language", "Menus, buttons and guidance. Sarvam translates them the first time, so a new language can take a moment."],
    ["Reply and document language", "Questions, plans, spoken replies and the labels inside your files."],
    ["How SAKSHAM talks", "Everyday speech, formal, or mixed with English words. Labels in documents always stay formal."],
    ["Writing style", "How long drafted documents are. It never affects prices or dates."],
  ] },
} as const;

/** The six kinds of work shown on the home page and in the menu. Each opens the product, ready to start. */
export const SOLUTIONS = [
  { key: "priced", name: "Quotations and invoices", text: "Exact totals and GST, in PDF and Excel", href: startWith("Make a quotation for twenty office chairs") },
  { key: "reports", name: "Reports and minutes", text: "Turn rough notes into clear documents", href: startWith("Summarise my meeting notes and list the follow-ups") },
  { key: "plans", name: "Study and work plans", text: "Dated steps that fit the time you have", href: startWith("Create a realistic study schedule for my exams") },
  { key: "reading", name: "Reading documents", text: "Pull the details out of a PDF or photo", href: `${startWith("Write a short report from the attached document")}&attach=1` },
  { key: "messages", name: "Messages and emails", text: "Drafted in your tone, for you to send", href: startWith("Draft a follow-up message to a customer") },
  { key: "tasks", name: "Tasks and automations", text: "Reminders and repeating work, on time", href: "/automations" },
] as const;
