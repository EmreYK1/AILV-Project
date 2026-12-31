import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getDeck, deleteDeck, updateDeck, renameDeck, setDeckCourses } from '../../services/slidesApi';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';
import type { DeckDetailResponse, SlideDraft } from '../../types/slides';

export function useDeckDetail(deckId: string | undefined) {
  const navigate = useNavigate();

  const [deck, setDeck] = useState<DeckDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState(false);

  useEffect(() => {
    async function loadDeck() {
      if (!deckId) return;

      try {
        setIsLoading(true);
        setError(null);
        const fetchedDeck = await getDeck(deckId);
        setDeck(fetchedDeck);
      } catch (err) {
        setError(getUserFriendlyMessage(err));
      } finally {
        setIsLoading(false);
      }
    }

    loadDeck();
  }, [deckId]);

  const handleDeleteConfirm = async () => {
    if (!deckId) return;

    try {
      setIsDeleting(true);
      setError(null);
      await deleteDeck(deckId);
      setIsDeleteDialogOpen(false);
      navigate('/slides/archive');
    } catch (err) {
      setError(getUserFriendlyMessage(err));
      setIsDeleteDialogOpen(false);
      setIsDeleting(false);
    }
  };

  const handleUpdateDeck = async (slides: SlideDraft[]): Promise<boolean> => {
    if (!deckId) return false;

    try {
      setIsUpdating(true);
      setError(null);
      setUpdateSuccess(false);
      const updatedDeck = await updateDeck(deckId, slides);
      setDeck(updatedDeck);
      setUpdateSuccess(true);
      setTimeout(() => setUpdateSuccess(false), 3000);
      return true;
    } catch (err) {
      setError(getUserFriendlyMessage(err));
      return false;
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUpdateCourses = async (courseIds: string[]) => {
    if (!deckId) return;
    const result = await setDeckCourses(deckId, courseIds);
    setDeck((current) => current ? { ...current, course_ids: result.course_ids } : current);
  };

  const handleRename = async (title: string) => {
    if (!deckId) return;
    await renameDeck(deckId, title);
    setDeck((current) => current ? { ...current, name: title } : current);
  };

  const handleBack = () => {
    navigate('/slides/archive');
  };

  return {
    deck,
    isLoading,
    error,
    isDeleteDialogOpen,
    isDeleting,
    isUpdating,
    updateSuccess,
    setIsDeleteDialogOpen,
    handleDeleteConfirm,
    handleUpdateDeck,
    handleUpdateCourses,
    handleRename,
    handleBack,
  };
}
