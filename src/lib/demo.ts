export const starterPrompt = "A local bakery has $600 to promote a Saturday opening. It can serve 120 customers, has two employees and has no email list. Propose a one-week plan. Show the budget and explain how to avoid long lines.";

export type Provider = "GPT" | "Claude";

export type Answer = {
  id: string;
  provider: Provider;
  model: string;
  prompt: string;
  text: string;
  createdAt: string;
  parentId?: string;
};

const bakery: Record<Provider, string> = {
  GPT: `Start with a clear offer: a free mini pastry for the first 60 customers, while supplies last. Keep the message focused on the Saturday opening and a specific arrival window.\n\nBudget\n• $200 — neighborhood flyers and counter cards at nearby businesses\n• $180 — location targeted social posts, Wednesday through Friday\n• $120 — 60 mini pastries at $2 each\n• $60 — sidewalk sign and printed queue signs\n• $40 — contingency\nTotal: $600\n\nOn Monday, confirm the offer and make a simple landing page with hours and the menu. On Tuesday, ask neighboring shops to display flyers. On Wednesday through Friday, publish one short video each day and run the local posts. On Saturday, give one employee the register and one the pickup station. Offer a short menu, prepack popular items, and hand out numbered pickup tickets. Stop promoting the free item once all 60 are claimed.\n\nCapacity check: 120 customers across a six hour opening is an average of 20 per hour. The team should test whether two people can actually serve that rate before promising an unrestricted rush.`,
  Claude: `Make the bakery's capacity the constraint. Invite people into three two hour windows instead of asking everyone to arrive at opening. The campaign should say “Opening Saturday — choose a time to visit” and link to a free reservation form. Walk-ins are welcome while capacity lasts.\n\nBudget\n• $150 — printed cards and small posters for nearby shops\n• $200 — local social ads with separate morning and afternoon messages\n• $100 — opening day samples\n• $50 — simple window signage\n• $100 — reserve for extra packaging or a second helper if demand is strong\nTotal: $600\n\nMonday: set the menu, serving time and maximum orders per 30 minutes. Tuesday: make the reservation form and share cards with nearby shops. Wednesday to Friday: post behind the scenes clips and run ads within a short radius. Saturday: prepare the top sellers in batches, post a visible wait estimate, and stop accepting time slots once the safe limit is reached.\n\nA useful first assumption is 20 customers per hour, but that is only an average. Time a practice order before launch. If an order takes more than three minutes of staff time, reduce the available slots or bring in help.`
};

export function createDemoAnswer(provider: Provider, prompt: string, parentId?: string): Answer {
  const followUp = parentId
    ? `${provider} follow-up for: “${prompt.trim()}”\n\nKeep the original request and draft visible while revising. For this demo, the revision calls out the capacity assumption: test average service time before committing to 120 customers, cap each arrival window, and show a clear wait estimate at the door. Adjust the promotion if the practice run shows the team cannot serve 20 customers per hour.`
    : bakery[provider];
  return { id: crypto.randomUUID(), provider, model: `${provider} sample`, prompt, text: followUp, createdAt: new Date().toISOString(), parentId };
}
