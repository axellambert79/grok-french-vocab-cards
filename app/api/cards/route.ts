import { handleCardsRequest } from "@/lib/cards-handler";

export const maxDuration = 60;

export async function POST(request: Request) {
  return handleCardsRequest(request);
}
