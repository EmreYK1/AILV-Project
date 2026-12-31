import { useState } from 'react';
import { regenerateSlide } from '../../services/slidesApi';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';
import type { SlideDraft } from '../../types/slides';

export function useSlideRegeneration(deckId: string, slide: SlideDraft) {
  const [proposal, setProposal] = useState<SlideDraft | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = async (instruction: string) => {
    setIsGenerating(true);
    setError(null);
    try {
      setProposal(await regenerateSlide(deckId, slide, instruction));
    } catch (generateError) {
      setError(getUserFriendlyMessage(generateError));
    } finally {
      setIsGenerating(false);
    }
  };

  return { proposal, isGenerating, error, generate, discardProposal: () => setProposal(null) };
}
