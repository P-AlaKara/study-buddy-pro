// OSCE tour content: one short set of steps per page of the OSCE journey,
// adapted to the station kind, interaction format and session mode on screen.
// Targets are `data-osce-tour` anchors; a step whose anchor isn't visible
// (e.g. a desktop-only panel on a phone) shows as a centred card instead.
import type { OsceInteractionFormat, OsceMode, OsceStationType } from "../schema.js";

export type OsceTourPage =
  "hub" | "library" | "setup" | "voice_check" | "door" | "station" | "viva" | "debrief";

/** Pages with a running clock: the clock pauses while the tour is open. */
export const TIMED_TOUR_PAGES: ReadonlySet<OsceTourPage> = new Set(["door", "station", "viva"]);

/** Where the tour may start by itself for a first-time student. */
export const AUTO_START_PAGES: ReadonlySet<OsceTourPage> = new Set(["hub", "library", "setup"]);

export const TOUR_STAGES: Array<{ label: string; pages: OsceTourPage[] }> = [
  { label: "Browse OSCEs", pages: ["hub"] },
  { label: "Scenarios", pages: ["library"] },
  { label: "Setup", pages: ["setup", "voice_check"] },
  { label: "Door note", pages: ["door"] },
  { label: "In the station", pages: ["station"] },
  { label: "Examiner viva", pages: ["viva"] },
  { label: "Results", pages: ["debrief"] },
];

export interface OsceTourPageInfo {
  page: OsceTourPage;
  stationKind?: "conversation" | "task";
  stationType?: OsceStationType;
  /** The interaction format in use (setup: the one selected). */
  format?: OsceInteractionFormat;
  mode?: OsceMode;
  /** Setup page: whether this station offers Voice. */
  voiceSupported?: boolean;
  /** Viva page: structured options or written answers. */
  answerStyle?: "options" | "text";
}

export interface OsceTourStep {
  id: string;
  title: string;
  /** Paragraphs; `**bold**` is emphasised. */
  body: string[];
  targets?: string[];
  /**
   * The student finishes this step by using the highlighted control (the tour
   * moves on when the page changes). Shown instead of a Next button.
   */
  waitFor?: string;
  /** The highlighted control stays usable (e.g. to change a setting) while Next is offered. */
  interactive?: boolean;
  /** Label for the Next button on this step. */
  primaryLabel?: string;
}

export function welcomeStep(info: OsceTourPageInfo | null): OsceTourStep {
  if (info && TIMED_TOUR_PAGES.has(info.page)) {
    return {
      id: "welcome-station",
      title: "Station tour",
      body: [
        "This tour explains the screen in front of you.",
        "Your attempt is safe: the station clock is **paused** while the tour is open, and nothing is submitted or reset.",
      ],
      primaryLabel: "Show me around",
    };
  }
  return {
    id: "welcome",
    title: "Welcome to OSCE practice",
    body: [
      "This short tour follows you through a station: choosing a scenario, setting it up, the door note, the station itself, the examiner viva and your results.",
      "It moves with you from page to page, and any station clock is paused while it's open. You can skip it at any time.",
    ],
    primaryLabel: "Start the tour",
  };
}

function hintStep(mode: OsceMode | undefined): OsceTourStep | null {
  if (mode === "practice") {
    return {
      id: "station-hint",
      title: "Hints",
      body: [
        "In Practice mode you can ask for up to **three hints** per attempt. Each one suggests a next step based on what you've covered so far.",
        "Hints are recorded in your marksheet, and the station clock keeps running while you read them.",
      ],
      targets: ["station-hint"],
    };
  }
  if (mode === "learn") {
    return {
      id: "station-hint",
      title: "Coach tips",
      body: [
        "In Learn mode, up to three coach tips suggest a next step whenever you're unsure. They don't affect your marks.",
      ],
      targets: ["station-hint"],
    };
  }
  return null;
}

const QUIT_STEP: OsceTourStep = {
  id: "station-quit",
  title: "Quit station",
  body: [
    "Leave the station at any time. You'll be asked to confirm, and the current attempt is discarded. Results from completed attempts are kept.",
  ],
  targets: ["station-quit"],
};

const READY_STEP: OsceTourStep = {
  id: "station-ready",
  title: "You're ready",
  body: ["The station clock starts as soon as you close the tour. Good luck."],
  primaryLabel: "Start the station",
};

function timerStep(info: OsceTourPageInfo): OsceTourStep {
  return {
    id: "station-timer",
    title: "Station timer",
    body: [
      info.format === "voice"
        ? "The time remaining for the consultation. It runs only while you're connected to the patient."
        : info.mode === "learn"
          ? "The time remaining for the task. In Learn mode the clock is relaxed, so you can take your time."
          : "The time remaining for the task. Watch it so you leave time to finish.",
      "It's **paused** while this tour is open.",
    ],
    targets: ["station-timer"],
  };
}

function conversationStationSteps(info: OsceTourPageInfo): OsceTourStep[] {
  const counselling = info.stationType === "communication";
  const steps: OsceTourStep[] = [timerStep(info)];
  if (info.format === "voice") {
    steps.push(
      {
        id: "station-patient",
        title: "Your patient",
        body: [
          "Watch the patient's expression as you talk. The status under their name shows when they're **listening**, **thinking** or **speaking**.",
        ],
        targets: ["station-patient"],
      },
      {
        id: "station-voice-controls",
        title: "Voice controls",
        body: [
          "**Begin consultation** connects you to the patient; then just speak. While you're connected you can mute your microphone, adjust the patient's volume and turn captions on or off.",
          "If the connection drops, the clock pauses until you reconnect.",
        ],
        targets: ["station-voice-controls"],
      },
      {
        id: "station-history",
        title: "Transcript",
        body: ["**Conversation history** shows everything said so far, whenever you need it."],
        targets: ["station-history"],
      },
    );
  } else {
    steps.push(
      {
        id: "station-patient",
        title: "Your patient",
        body: [
          "The animated patient shows how they're feeling, and their latest reply stays in view. Their expression changes with how you communicate.",
        ],
        targets: ["station-patient"],
      },
      info.format === "free_form"
        ? {
            id: "station-interaction",
            title: "Type what you would say",
            body: [
              counselling
                ? "Write what you would say to the patient, one point at a time, and send it. You can switch to Guided prompts at any time."
                : "Write your question as you would ask it, then send it. You can switch to Guided prompts at any time.",
            ],
            targets: ["station-interaction"],
          }
        : {
            id: "station-interaction",
            title: "Choose what to say or do",
            body: [
              "Pick a section, then choose a prompt. Each one takes station time and not everything will fit, so prioritise.",
              counselling
                ? "Check the patient's understanding and respond to their concerns as you go."
                : "Some prompts are poor technique, such as leading or jargon-heavy questions. Choose as you would in clinic.",
            ],
            targets: ["station-interaction"],
          },
      {
        id: "station-history",
        title: "Conversation history",
        body: [
          "Opens the full consultation transcript on demand, so the station stays uncluttered.",
        ],
        targets: ["station-history"],
      },
    );
  }
  const hint = hintStep(info.mode);
  if (hint) steps.push(hint);
  steps.push(
    {
      id: "station-finish",
      title: info.format === "voice" ? "End the consultation" : "Finish the task",
      body: [
        "When you've finished, end the task to meet the examiner. The viva runs within the station time.",
      ],
      targets: ["station-finish"],
    },
    QUIT_STEP,
    READY_STEP,
  );
  return steps;
}

function taskStationSteps(info: OsceTourPageInfo): OsceTourStep[] {
  const materials =
    info.stationType === "handover"
      ? "The patient's notes and results you'll hand over or present. Pick out what matters most."
      : info.stationType === "clinical_reasoning"
        ? "The clinical picture: history, observations and results. Use it to prioritise."
        : "Results, tracings or images to interpret. Work through them systematically.";
  const steps: OsceTourStep[] = [
    timerStep(info),
    {
      id: "station-materials",
      title: "Clinical workspace",
      body: [materials],
      targets: ["station-materials"],
    },
    {
      id: "station-sections",
      title: "Station tasks",
      body: [
        info.format === "free_form"
          ? "Work through each section and write your answer as you would say it to the examiner. Answers save as you type."
          : "Work through each section. Select your answer, then confirm it; confirmed answers are locked.",
        info.mode === "learn" ? "In Learn mode, each section also shows a teaching point." : "",
      ].filter(Boolean),
      targets: ["station-sections"],
    },
  ];
  if (info.mode === "practice") {
    const hint = hintStep("practice");
    if (hint) steps.push(hint);
  }
  steps.push(
    {
      id: "station-finish",
      title: "Complete the task",
      body: ["When you're done, finish the task to meet the examiner for the viva."],
      targets: ["station-finish"],
    },
    QUIT_STEP,
    READY_STEP,
  );
  return steps;
}

export function stepsForPage(info: OsceTourPageInfo): OsceTourStep[] {
  switch (info.page) {
    case "hub":
      return [
        {
          id: "hub-types",
          title: "Five OSCE station types",
          body: [
            "**History Taking** and **Communication & Counselling** are conversations with a simulated patient.",
            "**Data Interpretation**, **Clinical Reasoning & Management** and **Handover** are structured clinical tasks.",
          ],
          targets: ["hub-types"],
        },
        {
          id: "osce-specialties",
          title: "Filter by specialty",
          body: [
            "Use the specialty tabs to narrow the scenario list. Combine them with the **station type** and **difficulty** filters beside the results count.",
          ],
          targets: ["osce-specialties"],
          interactive: true,
        },
        {
          id: "hub-sequence",
          title: "Every station follows the same sequence",
          body: [
            "Read the door note, complete the timed task, answer the examiner's follow-up questions, then review your marks and feedback.",
          ],
          targets: ["hub-sequence"],
        },
        {
          id: "hub-choose",
          title: "Choose what to practise",
          body: [
            "Open a scenario or choose a station type to narrow the list. The tour continues when you leave this page.",
          ],
          targets: ["hub-types", "library-list"],
          interactive: true,
        },
      ];
    case "library":
      return [
        {
          id: "library-card",
          title: "Browse clinical scenarios",
          body: [
            "Each card is one scenario. Its tags show the **specialty**, **clinical system**, **difficulty** and **station duration**, with your best result once you've attempted it.",
          ],
          targets: ["library-card"],
        },
        {
          id: "library-filters",
          title: "Narrow the list",
          body: [
            "Filter by **difficulty** to find the right level of challenge, or switch **station type**. To change specialty, use the specialty tabs above the list.",
          ],
          targets: ["library-filters"],
          interactive: true,
        },
        {
          id: "library-choose",
          title: "Choose a scenario",
          body: ["Open any scenario to set up your station."],
          targets: ["library-list"],
          waitFor: "Open a scenario to continue",
        },
      ];
    case "setup": {
      const task = info.stationKind === "task";
      return [
        {
          id: "setup-formats",
          title: "Choose how you interact",
          body: [
            task
              ? "**Guided**: answer structured questions. **Free-form**: write your answers in your own words."
              : "**Guided**: choose from prepared questions and responses. **Free-form**: type in your own words.",
            info.voiceSupported
              ? "**Voice**: speak with the patient in real time using your microphone."
              : "",
          ].filter(Boolean),
          targets: ["setup-formats"],
          interactive: true,
        },
        {
          id: "setup-modes",
          title: "Choose a session mode",
          body: [
            "**Learn**: a guided learning environment with coaching and teaching points as you go.",
            "**Practice**: realistic timing, with up to three hints.",
            "**Exam**: formal exam conditions, with no assistance during the station.",
          ],
          targets: ["setup-modes"],
          interactive: true,
        },
        {
          id: "setup-start",
          title: "Start when you're ready",
          body: ["Check your choices, then continue to the candidate instructions."],
          targets: ["setup-start"],
          waitFor: "Continue when you're ready",
        },
      ];
    }
    case "voice_check":
      return [
        {
          id: "voice-check",
          title: "Check your microphone",
          body: [
            "Voice stations need your microphone. Allow access and test your sound here, then continue to the candidate instructions.",
          ],
          targets: ["voice-check"],
          waitFor: "Continue when your microphone is ready",
        },
      ];
    case "door":
      return [
        {
          id: "door-instructions",
          title: "Outside the station",
          body: [
            "The door note simulates the instructions posted outside a real OSCE station. It sets out the **clinical scenario** and your role.",
          ],
          targets: ["door-instructions"],
        },
        {
          id: "door-task",
          title: "Your task",
          body: [
            "Exactly what the examiner expects you to do. Read it carefully: the marks follow the task as written.",
          ],
          targets: ["door-task"],
        },
        {
          id: "door-reading",
          title: "Reading time",
          body: [
            "Reading time counts down here. It's separate from the station clock, and paused while this tour is open.",
          ],
          targets: ["door-reading"],
        },
        {
          id: "door-duration",
          title: "Station duration",
          body: ["The station length covers both the task and the examiner viva."],
          targets: ["door-duration"],
        },
        {
          id: "door-enter",
          title: "Enter when you're ready",
          body: [
            "When you've read the task carefully, enter the station. The station clock starts then.",
          ],
          targets: ["door-enter"],
          waitFor: "Enter the station to continue",
        },
      ];
    case "station":
      return info.stationKind === "task" ? taskStationSteps(info) : conversationStationSteps(info);
    case "viva":
      return [
        {
          id: "viva-examiner",
          title: "Dr. Ambrose, your examiner",
          body: [
            "At the end of every station, Dr. Ambrose asks three follow-up questions about your clinical reasoning.",
          ],
          targets: ["viva-examiner"],
        },
        {
          id: "viva-question",
          title: "The examiner's question",
          body: [
            "Answer from your own clinical knowledge and reasoning, as you would in the exam.",
          ],
          targets: ["viva-question"],
        },
        {
          id: "viva-responses",
          title: "Your response",
          body: [
            info.answerStyle === "text"
              ? "Answer in your own words, then submit. The examiner may ask one short follow-up question."
              : "Select your answer, then submit it.",
          ],
          targets: ["viva-responses"],
        },
        {
          id: "viva-progress",
          title: "Question progress",
          body: ["Shows which question you're on. Answered questions are marked off as you go."],
          targets: ["viva-progress"],
        },
        {
          id: "viva-timer",
          title: "Remaining time",
          body: [
            info.mode === "learn"
              ? "In Learn mode the viva isn't timed strictly. The clock is shown for reference."
              : "The viva runs within the station time; unanswered questions score zero when time runs out. It's paused while this tour is open.",
          ],
          targets: ["viva-timer"],
        },
        {
          id: "viva-ready",
          title: "Over to you",
          body: ["The viva clock resumes when you close the tour."],
          primaryLabel: "Continue the viva",
        },
      ];
    case "debrief":
      return [
        {
          id: "debrief-score",
          title: "Overall station score",
          body: [
            "Marks come only from the station's rubric. The headline shows a practice band to help you judge your progress.",
          ],
          targets: ["debrief-score"],
        },
        {
          id: "debrief-marksheet",
          title: "Domain-by-domain performance",
          body: [
            "Open any domain to see each assessment point, the evidence that earned it and the criteria you missed.",
          ],
          targets: ["debrief-marksheet"],
        },
        {
          id: "debrief-feedback",
          title: "Strengths and areas to improve",
          body: [
            "Your strengths, the important elements you missed, feedback on your reasoning and what to try next time.",
          ],
          targets: ["debrief-feedback"],
        },
        {
          id: "debrief-actions",
          title: "What next?",
          body: [
            "**Retry station** starts a fresh attempt of the same scenario; this result stays saved so you can track your improvement. **Return to stations** takes you back to choose another.",
          ],
          targets: ["debrief-actions"],
        },
        {
          id: "debrief-complete",
          title: "Tour complete",
          body: [
            "You've seen the whole OSCE journey. You can replay this tour at any time with **Take a tour**.",
          ],
          primaryLabel: "Finish",
        },
      ];
  }
}
