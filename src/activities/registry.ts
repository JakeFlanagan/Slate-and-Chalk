"use client";

import type { ComponentType } from "react";
import type { ActivityType } from "./schema";
import { FlashChild, FlashTeacher, OralTeacher, SentencesChild, TimerChild, TimerTeacher, WordsChild } from "./views/reading";
import { PaperChild, PaperTeacher, SpellChild, SpellTeacher } from "./views/writing";
import { ChooseChild, ItemsTeacher, NumberlineChild, PadChild } from "./views/maths";
import { ChallengeChild, DrawChild, DrawTeacher, InfoView, PickView, SortChild, SortTeacher, TalkView } from "./views/more";

export const VIEWS: Record<ActivityType, { child: ComponentType; teacher: ComponentType }> = {
  flash: { child: FlashChild, teacher: FlashTeacher },
  words: { child: WordsChild, teacher: OralTeacher },
  sentences: { child: SentencesChild, teacher: OralTeacher },
  timer: { child: TimerChild, teacher: TimerTeacher },
  spell: { child: SpellChild, teacher: SpellTeacher },
  paper: { child: PaperChild, teacher: PaperTeacher },
  pad: { child: PadChild, teacher: ItemsTeacher },
  numberline: { child: NumberlineChild, teacher: ItemsTeacher },
  choose: { child: ChooseChild, teacher: ItemsTeacher },
  sort: { child: SortChild, teacher: SortTeacher },
  talk: { child: TalkView, teacher: TalkView },
  pick: { child: PickView, teacher: PickView },
  draw: { child: DrawChild, teacher: DrawTeacher },
  challenge: { child: ChallengeChild, teacher: ItemsTeacher },
  info: { child: InfoView, teacher: InfoView },
};
