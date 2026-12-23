import Link from "next/link";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/bottom-nav";
import { btnDanger } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { archiveTemplate } from "../actions";
import type { ExerciseInfo } from "@/lib/gym/workout";
import { ConfirmForm } from "../forms";
import { TemplateHeader, TemplateItems } from "../template-editor";

export default async function TemplatePage({ params }: PageProps<"/gym/templates/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [tplRes, exRes] = await Promise.all([
    supabase
      .from("workout_templates")
      .select(
        "id, name, gym_focus, template_exercises(id, position, block, sets, rep_min, rep_max, target_rir, rest_seconds, exercises(name, measure, primary_muscles))",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("exercises").select("id, user_id, name, primary_muscles, secondary_muscles, equipment, mechanic, measure, is_main_lift, weight_step_kg").eq("archived", false).order("name"),
  ]);
  const t = tplRes.data;
  if (!t) notFound();

  const items = [...t.template_exercises].sort((a, b) => a.position - b.position);
  return (
    <PageShell active="/gym">
      <Link href="/gym/templates" className="text-xs text-neutral-500">
        ← Workouts
      </Link>
      <TemplateHeader key={t.id} id={t.id} name={t.name} focus={t.gym_focus} />
      <TemplateItems
        templateId={t.id}
        library={(exRes.data ?? []) as ExerciseInfo[]}
        items={items.map((it) => ({
          id: it.id,
          name: it.exercises?.name ?? "?",
          sets: it.sets,
          rep_min: it.rep_min,
          rep_max: it.rep_max,
          target_rir: it.target_rir,
          rest_seconds: it.rest_seconds,
          block: it.block,
          measure: it.exercises?.measure ?? "reps",
        }))}
      />

      <ConfirmForm
        action={archiveTemplate.bind(null, t.id)}
        message={`Archive ${t.name}? It disappears from the Gym tab; logged workouts stay.`}
        className="mt-6 text-center"
      >
        <button className={btnDanger}>Archive this workout</button>
      </ConfirmForm>
    </PageShell>
  );
}
