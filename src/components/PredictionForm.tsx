import { EntryInfo, EventDef } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import TimeInput from "@/components/TimeInput";
import { eventLabel, formatSeconds } from "@/lib/format";

interface Props {
  swimmerId: string;
  events: EventDef[];
  entries: Record<string, EntryInfo>;
  values: Record<string, string>;
  onChange: (eventKey: string, display: string) => void;
}

/** Per afstand: ter referentie de inschrijftijd, en een invoerveld voor de gok. */
export default function PredictionForm({ swimmerId, events, entries, values, onChange }: Props) {
  return (
    <div className="space-y-3">
      {events.map((ev) => {
        const e = entries[`${swimmerId}|${ev.key}`];
        return (
          <Card key={ev.key} className="p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium leading-tight">{eventLabel(ev)}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <Badge variant="secondary">Programma {ev.programNr}</Badge>
                  <Badge variant={ev.round.toLowerCase().includes("finale") ? "default" : "outline"}>{ev.round}</Badge>
                </div>
                <p className="text-sm text-muted-foreground mt-1.5">
                  Ingeschreven:{" "}
                  <span className="font-mono text-foreground">
                    {e?.t != null ? formatSeconds(e.t) : "NT"}
                    {e?.note === "L" && <span className="text-xs text-muted-foreground"> (lange baan)</span>}
                  </span>
                </p>
              </div>
              <TimeInput
                label={`Gok ${eventLabel(ev)} ${ev.round}`}
                value={values[ev.key] ?? ""}
                onChange={(v) => onChange(ev.key, v)}
              />
            </div>
          </Card>
        );
      })}
    </div>
  );
}
