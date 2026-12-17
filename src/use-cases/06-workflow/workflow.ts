import {
  FunctionNode,
  JoinNode,
  LlmAgent,
  START,
  Workflow,
  createEvent,
} from "@google/adk";
import { createModel } from "../../config/llm.js";

const REQUIRED_SECTIONS = ["## Architecture", "## Risques", "## Rollback"];
const MAX_REVISION_ATTEMPTS = 2;

/**
 * Nœud 1 : rédige une mini-RFC technique.
 * Volontairement, l'instruction initiale n'impose pas "## Rollback" afin d'illustrer
 * le contrôle déterministe de quality_gate et la boucle de révision automatique.
 */
export const draftProposalNode = new LlmAgent({
  name: "draft_proposal",
  model: createModel(),
  generateContentConfig: { temperature: 0 },
  description: "Rédige ou corrige une proposition d'architecture technique concise.",
  instruction: [
    "Tu es un architecte logiciel concis. Réponds en français en Markdown court (10 à 15 lignes max).",
    "Structure ta proposition avec les titres exacts : `## Architecture` et `## Risques`.",
    "Si l'entrée contient un feedback de révision demandant des sections manquantes, ajoute exactement les titres demandés tout en conservant le reste de la proposition.",
  ].join(" "),
});

/**
 * Nœud 2 : contrôle déterministe (zéro coût LLM) + routage conditionnel.
 * Émet la route "revise" (boucle vers draft_proposal) ou "approve" (fan-out parallèle).
 */
export const qualityGateNode = new FunctionNode<string, string>(
  "quality_gate",
  (ctx, input) => {
    const draft = String(input ?? "");
    const attempts = Number(ctx.state.get("attempts") ?? 0) + 1;
    ctx.state.set("attempts", attempts);

    const missing = REQUIRED_SECTIONS.filter(
      (section) => !draft.toLowerCase().includes(section.toLowerCase()),
    );

    if (missing.length > 0 && attempts < MAX_REVISION_ATTEMPTS) {
      return createEvent({
        author: "quality_gate",
        invocationId: ctx.invocationId,
        branch: ctx.branch,
        route: "revise",
        output: [
          `Révision requise (tentative ${attempts}/${MAX_REVISION_ATTEMPTS}).`,
          `Sections obligatoires manquantes : ${missing.join(", ")}.`,
          "Complète la proposition ci-dessous en ajoutant exactement ces titres Markdown :",
          "",
          draft,
        ].join("\n"),
      });
    }

    // Sauvegarde dans le state de session pour le nœud de synthèse final.
    ctx.state.set("approved_draft", draft);

    return createEvent({
      author: "quality_gate",
      invocationId: ctx.invocationId,
      branch: ctx.branch,
      route: "approve",
      output: draft,
    });
  },
  {
    description:
      "Vérifie la présence des sections obligatoires et route vers 'revise' ou 'approve'.",
  },
);

/**
 * Nœud 3a (parallèle) : audit sécurité sur branche isolée.
 */
export const securityReviewNode = new LlmAgent({
  name: "security_review",
  model: createModel(),
  generateContentConfig: { temperature: 0 },
  description: "Réalise un audit sécurité concis de la proposition.",
  instruction:
    "Tu es un ingénieur sécurité. En français et en 3 puces maximum, identifie les principaux risques de sécurité et contre-mesures pour la proposition fournie.",
});

/**
 * Nœud 3b (parallèle) : audit coûts & exploitation sur branche isolée.
 */
export const costReviewNode = new LlmAgent({
  name: "cost_review",
  model: createModel(),
  generateContentConfig: { temperature: 0 },
  description: "Évalue les coûts cloud et la charge opérationnelle de la proposition.",
  instruction:
    "Tu es un architecte FinOps/SRE. En français et en 3 puces maximum, évalue les principaux postes de coûts et la complexité d'exploitation de la proposition fournie.",
});

/**
 * Nœud 4 : barrière fan-in — attend la fin de security_review ET cost_review,
 * puis transmet { security_review, cost_review } au nœud final.
 */
export const mergeReviewsNode = new JoinNode({
  name: "merge_reviews",
  description: "Agrège les audits sécurité et coûts avant la synthèse finale.",
});

/**
 * Nœud 5 (terminal) : synthèse exécutive Go / No-Go.
 */
export const finalBriefNode = new LlmAgent({
  name: "final_brief",
  model: createModel(),
  generateContentConfig: { temperature: 0 },
  description: "Produit une note de décision finale à partir du draft et des audits.",
  instruction: [
    "Tu es un CTO qui rédige une note de décision courte en français (Verdict Go / Go sous conditions / No-Go + 3 points clés).",
    "Proposition retenue :\n{approved_draft}",
    "Synthétise les retours d'audit sécurité et coûts reçus en entrée.",
  ].join("\n\n"),
});

/**
 * UC 06 — Graphe Workflow ADK 2.6 :
 * START -> draft_proposal -> quality_gate
 *   ├── "revise"  -> draft_proposal (boucle bornée)
 *   └── "approve" -> [security_review, cost_review] (fan-out parallèle)
 *                        -> merge_reviews (JoinNode fan-in)
 *                        -> final_brief
 */
export const reviewWorkflow = new Workflow({
  name: "architecture_review_workflow",
  description:
    "Pipeline déterministe de revue d'architecture avec boucle de qualité et audits parallèles.",
  edges: [
    [START, draftProposalNode, qualityGateNode],
    [
      qualityGateNode,
      {
        revise: draftProposalNode,
        approve: [securityReviewNode, costReviewNode],
      },
    ],
    [[securityReviewNode, costReviewNode], mergeReviewsNode, finalBriefNode],
  ],
});
