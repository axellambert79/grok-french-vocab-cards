import { handleTranscribeRequest } from "@/lib/transcribe-handler";

export const maxDuration = 60;

export async function POST(request: Request) {
  return handleTranscribeRequest(request);
}
