// The Help centre (/en/help): how to use LearnerKits once signed in. Plain, offline help: every answer
// is on the page, there is no contact form. Keep each article true to the screens it describes; when a
// screen changes, update its article here.

export type HelpAudience = "everyone" | "student" | "parent" | "teacher" | "institute";
export type HelpArticle = {
  id: string;
  title: string;
  audience: HelpAudience[];
  summary: string;
  steps?: string[];
  notes?: string[];
};
export type HelpSection = { id: string; title: string; articles: HelpArticle[] };

export const helpAudiences: { id: HelpAudience | "all"; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "student", label: "Students" },
  { id: "parent", label: "Parents" },
  { id: "teacher", label: "Teachers" },
  { id: "institute", label: "Institute owners" },
];

export const helpSections: HelpSection[] = [
  {
    id: "getting-started",
    title: "Getting started",
    articles: [
      {
        id: "sign-in",
        title: "Sign in with Google",
        audience: ["everyone"],
        summary: "LearnerKits uses your Google account, so there is no separate password to remember.",
        steps: [
          "Press Sign in at the top right of any page.",
          "Choose your Google account in the window that opens and allow LearnerKits to see your name, email and profile picture.",
          "You come back to the page you started on, now signed in.",
        ],
        notes: [
          "Simulations, articles and the molecule chart work without signing in. You need an account for exam prep, mock exams, the classroom, the Teacher Kit, and the measurement and mission tools inside labs.",
          "Students under 18 should ask a parent or guardian before creating an account.",
        ],
      },
      {
        id: "registration",
        title: "Complete your registration",
        audience: ["everyone"],
        summary: "The first time you sign in, a short form asks who you are. It takes under a minute and decides which workspace you see.",
        steps: [
          "Choose Student, Parent, Teacher or Institute owner.",
          "Check your name, then pick your country, type your city and choose your preferred language.",
          "Students choose their level of study; parents choose their child's level. Institute owners give the institute's name; teachers can add their school.",
          "Choose the exam board you are preparing for or teach. If yours is not listed, pick Other board and type its name, or pick Not sure yet.",
          "Leave the newsletter box ticked to get new labs and exam tips by email, or untick it. Press Continue.",
        ],
        notes: ["You can change any of these later in Settings, under Your registration details."],
      },
      {
        id: "workspaces",
        title: "Student and teacher workspaces",
        audience: ["everyone"],
        summary: "After registration LearnerKits opens the workspace that fits your role. The sidebar on the left (the Menu button on a phone) holds everything you need.",
        notes: [
          "Students and parents get the student workspace: My classroom, My progress, Simulations, Exam preparation and Mock exams.",
          "Teachers and institute owners start in the teacher workspace: the Teacher Kit with classes, lessons, papers and results. They can switch to the student view from the Workspace mode switch in the sidebar profile.",
          "Your name, role and plan appear in the sidebar profile and in the top bar. Pressing your name in the top bar opens Settings.",
        ],
      },
    ],
  },
  {
    id: "students",
    title: "For students",
    articles: [
      {
        id: "join-class",
        title: "Join your teacher's class",
        audience: ["student"],
        summary: "Your teacher gives you a class code. Joining puts their assignments in your classroom.",
        steps: [
          "Open My classroom from the sidebar.",
          "Type the class code exactly as your teacher gave it and the name you want your teacher to see, then join.",
          "The class appears in your list, with its assignments underneath.",
        ],
        notes: ["If the code is refused, check it for typing mistakes and ask your teacher whether the class is full: each teacher's plan has a student limit."],
      },
      {
        id: "assignments",
        title: "Do and submit an assignment",
        audience: ["student"],
        summary: "Assignments are lessons or question papers your teacher sends, each with a due date.",
        steps: [
          "In My classroom, open an assignment from the To do list.",
          "For a lesson, work through it and write your observations and answer in the box. For a question paper, choose an answer for each question.",
          "Press Submit. Multiple-choice papers are marked at once; written answers show Awaiting review until your teacher marks them.",
          "When your teacher has marked it, your score and their feedback appear on the assignment.",
        ],
      },
      {
        id: "exam-prep",
        title: "Revise with Exam Prep",
        audience: ["student", "parent"],
        summary: "Exam Prep opens on the exam board you chose when you registered and turns each syllabus topic into a short lesson.",
        steps: [
          "Open Exam preparation from the sidebar. Your board's levels appear.",
          "Choose your level, then your subject, to see the full topic list for your syllabus.",
          "Open a topic: read the simple explanation, try the mini simulation, then study the worked example.",
          "Take the five-question topic test. Questions come in a new order each time and your best score is kept.",
        ],
        notes: [
          "Two topics in every course are free in full. The worked example, topic test and AI tutor for the other topics are part of Premium, which is coming soon; their explanations stay open to everyone.",
          "To study a different board, change your exam board in Settings.",
          "The practical skills tasks (finding a resistance from a V–I graph, finding g with a pendulum) are free and mark your work out of 12.",
        ],
      },
      {
        id: "mock-exams",
        title: "Take a timed mock exam",
        audience: ["student"],
        summary: "Mock exams are short, timed multiple-choice papers for Cambridge AS Level Physics 9702 and IGCSE Chemistry 0620.",
        steps: [
          "Open Mock exams from the sidebar and choose a set. Read the rules, then press Start; the clock starts now.",
          "Answer in any order. Use the numbered grid to jump between questions and Flag to mark ones to come back to. Nothing is marked until you submit.",
          "Press Submit when you are done. If time runs out the paper submits itself, and blank answers score zero.",
          "Read your score and the revision priorities, then go through each wrong answer with its worked explanation and linked lab.",
        ],
        notes: ["Results are saved to your account, so your past attempts stay with you on any device you sign in on."],
      },
      {
        id: "progress",
        title: "Check your progress",
        audience: ["student", "parent"],
        summary: "My progress shows the lab missions you have completed and your mock exam results. Topic test scores are on the My progress tab of Exam preparation.",
        notes: [
          "Lab missions and topic test scores are kept in this browser. Clearing your browser data, or using another device, starts them again; mock exam results and classroom work are saved to your account.",
        ],
      },
      {
        id: "labs",
        title: "Use the simulations",
        audience: ["everyone"],
        summary: "Every lab is a model you control: change one setting, read the result and explain it.",
        steps: [
          "Open Simulations from the sidebar, search for a topic or browse by subject.",
          "Read the short answer under the lab, then follow the numbered steps, which name the lab's real controls.",
          "Signed in, open Measurements and Missions inside the lab to record readings and complete challenges.",
          "Use Share to copy a link, or the embed code to place the lab on a school website.",
        ],
        notes: ["If a 3D lab shows a message that 3D is unavailable, your device or browser has 3D graphics turned off. The controls and readings still work; try another browser or turn on hardware acceleration in your browser settings."],
      },
    ],
  },
  {
    id: "parents",
    title: "For parents",
    articles: [
      {
        id: "parent-account",
        title: "Using LearnerKits as a parent",
        audience: ["parent"],
        summary: "Parents get the same student workspace, set to your child's level and exam board, so you can see exactly what they will study.",
        steps: [
          "Register as Parent and choose your child's level of study and exam board.",
          "Open Exam preparation to see your child's syllabus topics, and open any topic to read what it covers.",
          "Use Mock exams and the topic tests together with your child, then look at the revision priorities and explanations side by side.",
        ],
        notes: [
          "Each person should use their own Google account. Your child's classroom work and teacher feedback are linked to their account, not yours.",
          "LearnerKits is an independent study resource. It does not award grades or replace school teaching.",
        ],
      },
    ],
  },
  {
    id: "teachers",
    title: "For teachers and institute owners",
    articles: [
      {
        id: "teacher-start",
        title: "Set up the Teacher Kit",
        audience: ["teacher", "institute"],
        summary: "The Teacher Kit dashboard opens with an Overview of your classes, recent submissions and seats used.",
        steps: [
          "Open Classes & students and create a class. LearnerKits gives it a join code.",
          "Give the code to your students. They join from My classroom with their own Google accounts.",
          "Each student counts as one seat, however many of your classes they join. Plan & seats shows how many you have used.",
        ],
        notes: ["New workspaces start on the Basic plan with 10 student seats. Larger plans are arranged directly with LearnerKits rather than bought online."],
      },
      {
        id: "lessons",
        title: "Plan a lesson",
        audience: ["teacher", "institute"],
        summary: "The lesson planner builds a timed outline around LearnerKits labs that you then edit.",
        steps: [
          "Open Lessons and start a new lesson. Enter the topic and length, and attach any labs and video links.",
          "Use the template, or ask for an AI draft. A 45-minute lesson is split into starter, explanation, investigation, practice and exit ticket.",
          "Edit every line until it fits your class, then save. Nothing is used until you save it.",
        ],
        notes: ["Subject kits create a whole course outline: one editable chapter per topic with an objective, lesson, worksheet, homework, quiz, answer key and rubric. Check the topics against your own syllabus."],
      },
      {
        id: "papers",
        title: "Build a question paper",
        audience: ["teacher", "institute"],
        summary: "Combine original LearnerKits questions with your own and save them as a paper.",
        steps: [
          "Open Question bank & papers. Add questions from the bank or write your own, with the correct answer and an explanation.",
          "Set the time allowed and save the paper.",
          "Multiple-choice answers are marked automatically against your answer key when a student submits.",
        ],
      },
      {
        id: "assign-mark",
        title: "Assign work and give feedback",
        audience: ["teacher", "institute"],
        summary: "Send a lesson or paper to a class with a due date, then review what comes back.",
        steps: [
          "Open Assignments, choose the lesson or paper, the class and the due date, and assign it.",
          "Open Submissions to see every student's work. Score written responses and add feedback; students see both on their assignment.",
          "Open Class insights to see which topics each class answers worst, so you know what to reteach.",
        ],
        notes: ["Lessons, papers and grades can be exported to Word or CSV, so your material is never locked into LearnerKits."],
      },
      {
        id: "institute",
        title: "Running LearnerKits for an institute",
        audience: ["institute"],
        summary: "Institute owners use the same Teacher Kit, with the institute's name on their profile.",
        notes: [
          "Create a class for each group or teacher's set. Each student counts once across all your classes.",
          "For more seats than the Basic plan allows, arrange a larger plan with LearnerKits.",
          "Teachers on your staff should each sign in with their own Google account and register as Teacher.",
        ],
      },
    ],
  },
  {
    id: "account",
    title: "Account and settings",
    articles: [
      {
        id: "settings",
        title: "Change your details and preferences",
        audience: ["everyone"],
        summary: "Settings holds your registration details and how the site looks and behaves on this device.",
        steps: [
          "Press your name in the top bar, or open Settings from the sidebar.",
          "Under Your registration details press Edit details to change your role, location, language, level, institute, exam board or newsletter choice.",
          "Choose light or dark theme, 3D quality and reduced motion. These apply to this device.",
        ],
        notes: ["Changing your role from Student to Teacher (or back) changes which workspace you see."],
      },
      {
        id: "plans",
        title: "Free plan and Premium",
        audience: ["everyone"],
        summary: "Your plan shows next to your name. Everything described here works on the free plan unless it says Premium.",
        notes: [
          "Premium will add the AI science tutor, every exam-prep worked example and topic test, extra mock exam sets, and no advertising. It is coming soon and not on sale yet.",
          "Teachers see their Teacher Kit plan and seat limit instead.",
        ],
      },
      {
        id: "sign-out",
        title: "Sign out and your data on this device",
        audience: ["everyone"],
        summary: "Sign out from the bottom of the sidebar profile.",
        notes: [
          "To open your workspace faster, LearnerKits keeps a copy of your dashboard, plan and profile in this browser. Signing out deletes all of it from the device, so the next person using it sees nothing of yours.",
          "On a shared or school computer, always sign out when you finish.",
        ],
      },
    ],
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting",
    articles: [
      {
        id: "sign-in-problems",
        title: "Sign-in does not finish",
        audience: ["everyone"],
        summary: "If you come back from Google without being signed in, the browser usually blocked a step.",
        steps: [
          "Allow pop-ups and third-party sign-in for learnerkits.com, then press Sign in again.",
          "School accounts may block outside apps. Try a personal Google account, or ask your school's IT team to allow LearnerKits.",
          "Private browsing windows can forget your sign-in when they close. Use a normal window to stay signed in.",
        ],
      },
      {
        id: "lost-progress",
        title: "My lab missions or topic scores disappeared",
        audience: ["student", "parent"],
        summary: "Lab missions and topic test scores are stored in your browser, not your account.",
        notes: ["They reset if you clear browsing data, use a different browser or device, or use a private window. Mock exam results and classroom work are saved to your account and come back when you sign in."],
      },
      {
        id: "slow-3d",
        title: "A 3D lab is slow or blank",
        audience: ["everyone"],
        summary: "3D labs need your device's graphics.",
        steps: [
          "Lower 3D quality in Settings and turn on reduced motion.",
          "Close other heavy tabs, and make sure hardware acceleration is on in your browser settings.",
          "Try an up-to-date Chrome, Edge, Firefox or Safari.",
        ],
      },
      {
        id: "wrong-workspace",
        title: "I see the wrong workspace or exam board",
        audience: ["everyone"],
        summary: "Both come from your registration details.",
        notes: ["Open Settings, press Edit details and change your role or exam board. Students and parents always see the student workspace; teachers and institute owners can switch between the two."],
      },
    ],
  },
];
