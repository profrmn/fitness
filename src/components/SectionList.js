import React from "react";
import { useStore } from "../state/store";
import { kneeSubsForText } from "../generator/knee";
import SectionCard from "./SectionCard";
import WodCard from "./WodCard";

// Renders plan or generated sections.
//   isDone(id), onToggle(id), getLog(id, field), setLog(id, field, value), onRegenerate(id)
// Any handler can be omitted to hide that control.
// `equipment` is the gear the workout was built for (null when unknown, as for the base plan).
// With the partner knee-friendly toggle on, every movement that loads the knee gets a swap.
export default function SectionList({ sections, isDone, onToggle, getLog, setLog, onRegenerate, equipment = null }) {
  const { state } = useStore();
  const custom = state.customMovements;
  const subFor = state.kneeSubs ? (text) => kneeSubsForText(text, { equipment, custom }) : null;
  return sections.map((sec) => {
    const props = {
      sec,
      done: isDone ? isDone(sec.id) : false,
      onToggle: onToggle ? () => onToggle(sec.id) : null,
      getLog: getLog ? (field) => getLog(sec.id, field) : null,
      setLog: setLog ? (field, v) => setLog(sec.id, field, v) : null,
      onRegenerate: onRegenerate ? () => onRegenerate(sec.id) : null,
      subFor,
    };
    return sec.kind === "wod" ? <WodCard key={sec.id} {...props} /> : <SectionCard key={sec.id} {...props} />;
  });
}
