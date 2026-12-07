import type { ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { BookOpen, ClipboardList, UserRound } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CategoryBackdrop } from "./category-backdrop";
import { currentPerson } from "./model";
import { Empty } from "./shell";
import { usePrototype } from "./store";

const personaGroups = [
  {
    role: "employer",
    label: "Rekruter",
    purpose:
      "Przeglądaj zgłoszenia i oceniaj aplikacje. W badaniu porównasz profil z kartą wkładu.",
    icon: ClipboardList,
  },
  {
    role: "candidate",
    label: "Kandydat",
    purpose: "Przeglądaj oferty, wyślij aplikację i przygotuj kartę swojego wkładu w projekt.",
    icon: UserRound,
  },
  {
    role: "operator",
    label: "Prowadzący",
    purpose: "Otwórz materiały case study i pobierz przykładowy zestaw danych.",
    icon: BookOpen,
  },
] as const;

export function PersonPicker() {
  const { state, run } = usePrototype();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next");
  const audience = params.get("audience");
  const safeNext = next && /^\/(?!\/)/.test(next) && !next.startsWith("/auth") ? next : null;
  return (
    <section
      className={cn("prototype-section max-w-4xl", audience === "employer" && "category-hero")}
    >
      {audience === "employer" && <CategoryBackdrop scene="employer" />}
      <h1>Wybierz osobę</h1>
      <p className="mt-4 mb-8 text-muted-foreground">
        Wybierz rolę, którą chcesz wypróbować. Wszystkie osoby i zgłoszenia w demo są fikcyjne.
      </p>
      <div className="persona-groups">
        {personaGroups.map(({ role, label, purpose, icon: Icon }) => {
          if ((audience === "candidate" || audience === "employer") && role !== audience)
            return null;
          const people = state.people.filter((person) => person.role === role);
          if (!people.length) return null;
          return (
            <section key={role} aria-labelledby={`persona-${role}`}>
              <div className="persona-group-heading">
                <span className="demo-section-icon">
                  <Icon aria-hidden="true" size={20} />
                </span>
                <div>
                  <h2 id={`persona-${role}`}>{label}</h2>
                  <p>{purpose}</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {people.map((person) => (
                  <article key={person.id} className="prototype-panel persona-card">
                    <h3>{person.name}</h3>
                    <p>{person.headline}</p>
                    <Button
                      variant="outline"
                      onClick={() => {
                        run({ type: "select_person", id: person.id });
                        navigate(
                          person.role === "candidate"
                            ? (safeNext ?? "/app")
                            : person.role === "employer"
                              ? "/app/oferty"
                              : "/app/case",
                        );
                      }}
                    >
                      Wejdź jako {person.name}
                    </Button>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
export function RequireRole({
  role,
  children,
}: {
  role?: "candidate" | "employer" | "operator";
  children: ReactNode;
}) {
  const { state } = usePrototype();
  const person = currentPerson(state);
  if (!person) return <PersonPicker />;
  if (role && person.role !== role)
    return (
      <Empty>
        <h1>Ten widok wymaga innej roli</h1>
        <p className="my-4">
          Ten widok jest dostępny dla{" "}
          {role === "candidate" ? "kandydata" : role === "employer" ? "pracodawcy" : "prowadzącego"}
          .
        </p>
        <Link className={buttonVariants({ variant: "outline" })} to="/auth/sign-in">
          Zmień osobę
        </Link>
      </Empty>
    );
  return children;
}
