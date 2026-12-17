export interface LessonStep {
  title: string;
  body: string;
  /** Optional arch node to select/highlight. */
  focusNodeId?: string;
  /** Slow the sim while this step is active. */
  slowMotion?: boolean;
}

export interface Lesson {
  id: string;
  title: string;
  summary: string;
  steps: LessonStep[];
}

export const LESSONS: Lesson[] = [
  {
    id: 'journey',
    title: 'Instruction journey',
    summary: 'Follow one instruction from fetch to retire.',
    steps: [
      {
        title: 'Fetch',
        body: 'The frontend asks L1I for the next instruction. The program counter names the address.',
        focusNodeId: 'core-0-frontend',
        slowMotion: true
      },
      {
        title: 'Decode & rename',
        body: 'Decode turns bytes into micro-ops. Rename maps architectural registers to physical ones so dependent ops can overlap.',
        focusNodeId: 'core-0-decode',
        slowMotion: true
      },
      {
        title: 'Schedule & execute',
        body: 'The scheduler issues ready ops to ALUs, AGUs, or the FPU. Out-of-order execution hides latency.',
        focusNodeId: 'core-0-alu',
        slowMotion: true
      },
      {
        title: 'Memory',
        body: 'Loads and stores go through AGUs into L1D. Misses climb to L3, then DRAM via the memory controllers.',
        focusNodeId: 'core-0-l1d',
        slowMotion: true
      },
      {
        title: 'Writeback & retire',
        body: 'Results land in the ROB. Retirement commits in program order so exceptions look precise.',
        focusNodeId: 'core-0-rob',
        slowMotion: true
      }
    ]
  },
  {
    id: 'coherence',
    title: 'Cache coherence',
    summary: 'How private L1s stay consistent through the fabric.',
    steps: [
      {
        title: 'Private L1',
        body: 'Each core keeps hot lines in its own L1D. That is fast — and a coherence hazard if two cores share data.',
        focusNodeId: 'core-0-l1d'
      },
      {
        title: 'Shared L3',
        body: 'L3 slices on the ring hold a larger shared working set and help snoop traffic find owners.',
        focusNodeId: 'l3-n'
      },
      {
        title: 'On-die fabric',
        body: 'The fabric carries coherency messages between cores and cache slices so every core sees one memory.',
        focusNodeId: 'fabric'
      },
      {
        title: 'DRAM path',
        body: 'When L3 misses, memory controllers fetch cache lines from DRAM and refill the hierarchy.',
        focusNodeId: 'mem-n'
      }
    ]
  },
  {
    id: 'pipeline',
    title: 'Why pipelines exist',
    summary: 'Overlap stages so the silicon stays busy.',
    steps: [
      {
        title: 'One at a time is slow',
        body: 'If fetch waited for retire before starting the next instruction, most of the die would sit idle.',
        focusNodeId: 'core-0'
      },
      {
        title: 'Overlap the stages',
        body: 'While one op executes, another decodes and a third fetches. Throughput rises without a faster clock.',
        focusNodeId: 'core-0-scheduler'
      },
      {
        title: 'Watch the tracker',
        body: 'Select core 1 and open the pipeline list — several instructions occupy different stages at once.',
        focusNodeId: 'core-1'
      }
    ]
  }
];

export function lessonById(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}
