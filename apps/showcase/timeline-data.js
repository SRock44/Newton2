// Static scripts also work when index.html is opened directly from disk.
// Implementation dates use New York time. GitHub merge and publication times use UTC.
const spring = [
  {
    date: '01-15', category: 'Research', title: 'A new project with a working prototype',
    summary: 'The team kicked off the senior project with architecture planning and a review of Firebase’s role in the app.',
    before: 'The 2025 course project already ran on Firebase.',
    why: 'Before changing the product, the team needed to understand which parts of the browser app depended on Firebase.',
    impact: 'The spring report dates kickoff to January 15 and Firebase design work to January 20. Both are planning dates.',
    tech: 'React, Firebase', sources: ['figures']
  },
  {
    date: '02-01', category: 'Research', title: 'Testing Groq and planning the semester',
    summary: 'The spring report dates Groq integration testing to February 1 and team strategy sessions to February 15. A contributor guide followed on February 17.',
    before: 'Groq and a choice of models were already in use by December 2025.',
    why: 'Testing the existing connection gave the team a starting point for decisions about chat and model support.',
    impact: 'The onboarding guide mapped the codebase and architecture for new teammates.',
    tech: 'Groq API, Markdown', sources: ['figures', '0f5bad0', 'd6903c3', 'be581db']
  },
  {
    date: '03-02', category: 'Infrastructure', title: 'Automated checks for both branches',
    summary: 'GitHub Actions began checking code quality, types, tests and builds on dev and main.',
    before: 'The project already had tests. Running them consistently was a separate problem.',
    why: 'A shared check could catch integration errors before a change reached the main branch.',
    impact: 'The CI/CD work added continuous integration and a branch check. PR #1 merged March 3 UTC. These workflows stopped at the build step.',
    tech: 'GitHub Actions, ESLint, TypeScript', sources: ['1a7874e', '8c426ad']
  },
  {
    date: '03-02', category: 'Added', title: 'Chat learns to read images',
    summary: 'Students could upload an image and ask about its text. Newton tracked the original file for deletion with the chat.',
    before: 'Newton could already extract text from PDFs, Word files and slides.',
    why: 'A photo of a problem needs visual analysis before its contents can become useful chat context.',
    impact: 'Optical character recognition (OCR) was followed on March 3 by classification into eight image types and full-size originals in Firebase Storage. By March 6, reserving paths before upload let chat deletion clean up images even when messages were sent quickly.',
    tech: 'Groq Vision, Llama 4 Scout, Firebase Storage, Firestore', sources: ['4bae8ae', 'ce94c29', '32407ae', 'd76c22f', '2105fc5', '85cae73']
  },
  {
    date: '03-30', category: 'Improved', title: 'A dependency audit reduces known risks',
    summary: 'The team updated packages and addressed lint failures in the spring codebase.',
    before: 'The team recorded 51 findings in its dependency audit.',
    why: 'Outdated packages carried known issues into each new build.',
    impact: 'PR #5 reported nine remaining findings after the updates. That count describes the audit at the time.',
    tech: 'npm, ESLint', sources: ['bb201fa', '13b0b4c']
  },
  {
    date: '03-30', category: 'Changed', title: 'Uploaded documents get a cleanup path',
    summary: 'Newton extended storage and deletion tracking from images to documents attached in chat.',
    before: 'Text extraction could supply a prompt without managing the original document through deletion.',
    why: 'Deleting a conversation should also clean up the files associated with it.',
    impact: 'The March implementation linked document paths to messages and updated storage rules. PR #6 merged into dev on April 2 UTC.',
    tech: 'Firebase Storage, Firestore', sources: ['26a8103', '95991b1']
  },
  {
    date: '04-07', category: 'Removed', title: 'Gemini leaves the chat pipeline',
    summary: 'The team removed Gemini and redesigned chat around streaming Groq replies, with better support for conversation context.',
    before: 'The client contained a separate Google AI integration alongside Groq.',
    why: 'One provider path could handle multiple models and deliver a reply as it was written.',
    impact: 'Students could start reading while Newton generated the rest of the answer, including equations, code and tables.',
    tech: 'Groq SDK, React, KaTeX', sources: ['1c87603', 'd0872b9', '05659c7', 'd5dba5d']
  },
  {
    date: '04-07', category: 'Added', title: 'From a chat reply to a downloadable PDF',
    summary: 'A side-by-side preview let students read a generated document while continuing the conversation.',
    before: 'Newton could read uploaded files, but generated material lived in the conversation.',
    why: 'Follow-up questions needed the original document context, and study guides needed a portable format.',
    impact: 'Students could ask follow-up questions about the same upload and export a multi-page study guide as a PDF.',
    tech: 'jsPDF, html2canvas, React', sources: ['9894a97', '7630727', '9c7c056']
  },
  {
    date: '04-08', category: 'Improved', title: 'Feedback and preferences carry forward',
    summary: 'Students could rate a reply, request another answer and set preferences for future responses.',
    before: 'Reopening a saved chat gave access to its transcript.',
    why: 'A transcript alone says little about how a student wants a concept explained.',
    impact: 'Saved user memory and response settings gave Newton context beyond the immediate question. Retry let students revisit an answer in place.',
    tech: 'Firestore, TypeScript, React', sources: ['6a6d07d']
  },
  {
    date: '04-09', category: 'Rebuilt', title: 'One chat service becomes a team of agents',
    summary: 'MasterAgent took over routing. Specialists handled conversation, flashcards and document creation.',
    before: 'ChatServiceImpl mixed routing, session state, prompts and generation in one class.',
    why: 'A change to paper formatting should have little bearing on how Newton makes a flashcard.',
    impact: 'A new professional document pipeline supported MLA, APA and Chicago layouts with selectable text through print-to-PDF. ThinkingAgent joined the branch on April 13.',
    tech: 'TypeScript, Groq, print CSS', sources: ['634a99e', '6576ae0', 'pr12']
  },
  {
    date: '05-04', category: 'Changed', title: 'The agent refactor reaches dev',
    summary: 'PR #12 brought the April implementation into the shared development branch on May 4 UTC.',
    before: 'The new agents and professional paper preview had been developed on a separate branch.',
    why: 'The team needed a shared version to document how messages and files moved through the system.',
    impact: 'On May 6, system diagrams and report figures captured the architecture. The legacy main branch stayed at its March snapshot.',
    tech: 'TypeScript, Mermaid, Markdown', sources: ['7346393', '82c007a', '8e257be', 'systems']
  }
];

const fall = [
  {
    date: '09-11', category: 'Rebuilt', title: 'A self-hosted backend and a native desktop app',
    summary: 'The new repository paired a FastAPI service with a Tauri desktop shell and an isolated development stack.',
    before: 'The spring browser app talked directly to Firebase services.',
    why: 'A shared backend gave the team control over account access, storage and the code that handles a request.',
    impact: 'Students could sign in and stream chat replies on desktop. Browser-based login followed on September 12.',
    tech: 'Tauri, React, TypeScript, FastAPI, Keycloak, PostgreSQL, pgvector, MinIO, Redis, Caddy',
    sources: ['d070dd1', '5902a73', '36b133b']
  },
  {
    date: '09-11', category: 'Changed', title: 'One Tutor draws on three kinds of memory',
    summary: 'A server-side router sends chat to one Tutor with access to recent turns, session summaries and durable profile facts.',
    before: 'In spring, a browser coordinator routed messages among several agents.',
    why: 'Replaying every past conversation would send unrelated history with each question.',
    impact: 'Redis keeps recent context close at hand. PostgreSQL stores summaries and searchable facts. September 16 changes restored recent messages after cache expiry and triggered periodic summaries.',
    tech: 'Python, Redis, PostgreSQL, pgvector', sources: ['7323c49', '00546a4', '0080470', 'router']
  },
  {
    date: '09-12', category: 'Added', title: 'The Tutor can run code and graph functions',
    summary: 'Tool calls connected chat to a calculator, unit converter, isolated Python runner and symbolic math engine.',
    before: 'The spring chat could display formatted equations and code.',
    why: 'A plausible explanation of a calculation is easier to check when students can see computed results.',
    impact: 'Newton could run Python in a separate sandbox, manipulate expressions with SymPy and display interactive plots alongside answers.',
    tech: 'Python, Docker, SymPy, Plotly', sources: ['8cda1a3', '9dcc2c9', 'fb773be', 'ec66fe6', 'cdb8f8d']
  },
  {
    date: '09-12', category: 'Rebuilt', title: 'Finding the right passage in a library',
    summary: 'Retrieval-augmented generation (RAG) brought relevant passages from a student’s uploads into chat.',
    before: 'Spring chat cached extracted text from the current session.',
    why: 'A question about one paragraph rarely needs the entire textbook.',
    impact: 'Newton splits documents into overlapping passages, indexes their meaning and searches only that student’s material. MinIO keeps the original file.',
    tech: 'FastEmbed, pgvector, MinIO', sources: ['3d6b33c', 'a5a789f']
  },
  {
    date: '09-12', category: 'Added', title: 'A syllabus becomes a study plan',
    summary: 'Newton turned an uploaded syllabus into a list of study tasks and dates that students could review.',
    before: 'Students could ask questions about a syllabus but had to organize the answers themselves.',
    why: 'Coursework is easier to act on when each assignment has a place outside the chat transcript.',
    impact: 'Students could review and remove saved tasks. From September 21, they could also build a plan from a topic alone.',
    tech: 'FastAPI, PostgreSQL, React', sources: ['3ec4c4a', '3e2d6ca', '503da64']
  },
  {
    date: '09-12', category: 'Improved', title: 'Practice adapts to past results',
    summary: 'Spaced repetition scheduled the next flashcard review. Recent exam scores guided the difficulty of the next practice test.',
    before: 'The inherited app already generated and saved flashcards.',
    why: 'Students need to know what to revisit and when, especially as a collection grows.',
    impact: 'FSRS updates due dates from review ratings. Practice exams use up to three recent completed scores and reveal explanations after submission.',
    tech: 'FSRS, Python, PostgreSQL', sources: ['1da6f2b', 'f3c2f36']
  },
  {
    date: '09-14', category: 'Added', title: 'Learn Mode puts students in the loop',
    summary: 'Step checks, checkpoints and graph sliders let students try an idea before reading on.',
    before: 'A worked answer could show a sequence of steps without asking the student to attempt one.',
    why: 'A short check can reveal exactly which step needs another explanation.',
    impact: 'Students could enter a math step or change a plot parameter. Separate Focus Mode controls reinforced guided questioning on the server on September 21.',
    tech: 'React, SymPy, Plotly, Python', sources: ['78f3402', '6529dda', 'be91f31', '738d4a9']
  },
  {
    date: '09-15', category: 'Rebuilt', title: 'Newton Notepad captures a lecture',
    summary: 'The desktop companion became an editable notebook with course tags, highlighted-text actions and lecture recording.',
    before: 'The first Notepad displayed progressive math steps from chat.',
    why: 'Students needed to keep their own notes and ask about a passage without losing their place.',
    impact: 'Newton transcribed recorded lecture segments into notes that students could edit.',
    tech: 'Tauri, MediaRecorder, Whisper, React', sources: ['85e0cae', '7bf2eff', '0825820']
  },
  {
    date: '09-16', category: 'Added', title: 'Dictation grows into conversation practice',
    summary: 'Students could dictate a message and listen to replies. On September 19, Newton added spoken exchanges for language practice.',
    before: 'The speech services arrived September 13, ahead of the chat controls.',
    why: 'Language learners need to hear and produce speech in the same exercise.',
    impact: 'Whisper transcribed speech and Piper read replies in the target language. Mandarin joined the available voices in November.',
    tech: 'Whisper, Piper, React', sources: ['81eb5f3', '18107a4', 'c9ac32f']
  },
  {
    date: '09-21', category: 'Infrastructure', title: 'A public website and desktop release pipeline',
    summary: 'The team built a Next.js site and automated packaging and updater signatures for Tauri releases.',
    before: 'A working desktop build still needed a distribution path.',
    why: 'Students needed a place to learn about Newton and a repeatable way to obtain new versions.',
    impact: 'GitHub published desktop v0.1.0 on September 22 UTC. Apple signing and production web hosting followed separately in November.',
    tech: 'Next.js, GitHub Actions, Tauri', sources: ['ac90a18', '3f283c9', 'a08350c', 'v0.1.0']
  },
  {
    date: '10-01', category: 'Infrastructure', title: 'Backups and a record of deleted files',
    summary: 'The team repaired the nightly backup job and added a database record for document deletions.',
    before: 'September backup scripts existed, but scheduled runs were failing. Some deletions bypassed application logs.',
    why: 'Recovery depends on having a usable copy and understanding how a document disappeared.',
    impact: 'The scheduled job could run again. A PostgreSQL trigger records deletions even when a reason is missing.',
    tech: 'PostgreSQL, MinIO, cron', sources: ['25176c8', '50eafc4', '05d0e8c']
  },
  {
    date: '10-06', category: 'Infrastructure', title: 'Production moves to a dedicated server',
    summary: 'The backend moved to a dedicated production host. The original machine remained available for development and testing.',
    before: 'The team had been running the backend on the original shared host.',
    why: 'Experiments and live workloads needed distinct deployment targets.',
    impact: 'Separate deployment scripts let the team work on the development stack without deploying those changes to production.',
    tech: 'Docker Compose, Git, shell scripts', sources: ['a5459a7']
  },
  {
    date: '11-04', category: 'Rebuilt', title: 'The learning environment returns to the browser',
    summary: 'The web client reused the desktop React application. On November 5, Caddy began serving the website and web client in production.',
    before: 'The fall rebuild started on desktop. The public website introduced Newton but was separate from the working client.',
    why: 'Sharing the app kept the two interfaces aligned while browser sign-in and native features required different handling.',
    impact: 'Students could open chat in a browser without installing the desktop app.',
    tech: 'React, TypeScript, Vite, Keycloak, Caddy', sources: ['907940f', 'f1ff7bb', '4b3b982']
  },
  {
    date: '11-05', category: 'Improved', title: 'Signed and notarized Mac builds',
    summary: 'The desktop release workflow added Apple Developer ID signing and submission for notarization.',
    before: 'Tauri updater signatures checked updates, while macOS required its own publisher checks.',
    why: 'Students installing Newton on a Mac needed the operating system to recognize the publisher.',
    impact: 'The team also activated the in-app updater. GitHub published desktop v0.2.7 on November 5 UTC.',
    tech: 'Tauri, Apple Developer ID, GitHub Actions', sources: ['551db37', '2abe902', 'v0.2.7']
  },
  {
    date: '11-11', category: 'Added', title: 'Mandarin practice and source-code uploads',
    summary: 'Conversation Practice gained a Mandarin voice. Students could also drop programming assignments into chat.',
    before: 'Spoken practice supported English, Spanish and French. The document picker accepted a narrower range of text formats.',
    why: 'Language learners needed matching audio, and programming students needed to share their original source files.',
    impact: 'Piper could read Mandarin replies. Common code files such as Python and Java went through the plain-text document path.',
    tech: 'Piper, Whisper, React, FastAPI', sources: ['3bc48be', '7e495ae']
  },
  {
    date: '11-11', category: 'Removed', title: 'Windows builds move to internal testing',
    summary: 'After classroom testing, the team stopped distributing the Windows installer publicly. Students could still use Newton in a browser.',
    before: 'The website promoted a Windows installer alongside other downloads.',
    why: 'The advising professor recommended withdrawing the public option after testing it in class.',
    impact: 'The release workflow continued to produce Windows builds for the team to test.',
    tech: 'Next.js, Tauri, GitHub Actions', sources: ['cf44840']
  }
];

// Each row is a generation in the spring tree, or a layer of the infrastructure.
const agents = [
  {
    MasterAgent: 'The coordinator owns sessions, authentication state and user memory. It routes requests to four specialists and supplies the helpers used by DocumentAgent.'
  },
  {
    ChatAgent: 'Handles ordinary conversation and streams replies using the current session and saved user context.',
    FlashcardAgent: 'Recognizes requests for flashcards, generates a set and saves it with the session.',
    DocumentAgent: 'Chooses between a study resource and a professional paper. It uses the three helpers below to classify, write and format the document.',
    ThinkingAgent: 'Runs research and analysis in parallel, then combines both into one answer. This path joined the April refactor after the first three specialists.'
  },
  {
    ClassifierAgent: 'Checks whether a message asks for a document, then identifies the kind of document requested.',
    WriterAgent: 'Builds a prompt for the selected document type and asks the model to draft the text.',
    FormatterAgent: 'Extracts details such as title, course, author information and citation style for the document preview.'
  }
];

const managed = [
  {
    'React + TypeScript': 'The inherited interface ran in a browser and called Firebase directly. The fall clients retained React and TypeScript and gained a shared API.'
  },
  {
    'Firebase Authentication': 'Handled sign-in for the browser. Keycloak took over identity and login flows in the rebuild.',
    Firestore: 'Stored sessions, messages and user settings. PostgreSQL took over long-term records and Redis now caches recent context.',
    'Firebase Storage': 'Kept uploaded images and documents outside the chat records. MinIO now stores file content.'
  },
  {
    'Firebase Hosting': 'Served the web application. In the fall, Caddy took over web traffic on infrastructure managed by the team.'
  }
];

const hosted = [
  {
    'React + TypeScript + Tauri': 'The desktop app wraps a React interface in a native Tauri shell. The browser reuses that interface without the shell.',
  },
  {
    Caddy: 'Routes incoming web traffic to the public site, web app and services. It takes on the web serving role previously provided by Firebase Hosting.',
    FastAPI: 'The Python backend handles chat, tools and application data for both clients. It replaces much of the direct browser-to-service logic.'
  },
  {
    Keycloak: 'Runs login and issues identity tokens in place of Firebase Authentication. FastAPI checks the tokens.',
    'PostgreSQL + pgvector': 'Relational tables replace Firestore records. The pgvector extension adds similarity search over document passages and profile facts.',
    Redis: 'Caches recent conversation context and queues background work. This is an added layer alongside persistent storage.',
    MinIO: 'Provides object storage for uploads, notes and generated files. It replaces Firebase Storage.'
  },
  {
    'Dedicated production server': 'The team moved production to a separate server in October. It operates the services and is responsible for updates and recovery.'
  }
];

const comparisons = {
  Chat: ['A single chat service handled requests.', 'Spring introduced specialized agents. The fall Tutor can call tools to calculate, search or run code.', '634a99e 8cda1a3 router'],
  Documents: ['Newton extracted text from uploaded files.', 'Retrieval finds passages relevant to a question. A separate paper writer added plan approval and drafting on September 13, then checks for overlap between citations and sources on September 21.', '3d6b33c 191b7d1 7083cbb'],
  Flashcards: ['Students could generate and save a deck.', 'Each review rating helps FSRS decide when that card should come back.', '1da6f2b'],
  'Learning tools': ['Students read an explanation in chat.', 'Students can try a step, move a graph slider or play a quiz generated from their own cards.', '6529dda 693a50f'],
  Platforms: ['Students opened a web app backed by Firebase.', 'A native Tauri desktop app and a browser client share the same React interface and API.', 'd070dd1 f1ff7bb'],
  Planning: ['Students could ask for help with coursework in chat.', 'A syllabus becomes a personal list of tasks that students can revisit. Dates like “Week 5” stay in the instructor’s words.', '3ec4c4a 3e2d6ca']
};
