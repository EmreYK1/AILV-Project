// src/types/collectionExtension.ts
// Typen für "Weitere Fragen generieren" und die Entwurfsvorschau (Backend: routes_archive_extend / archive_models).

import { MAX_QUESTION_COUNT } from '../constants/formConstants';
import type { FinalQuestion } from './api';
import type { GeneratedQuestion } from './generatedQuestion';

export const EXTENSION_COUNT_MIN = 1;
export const EXTENSION_COUNT_MAX = MAX_QUESTION_COUNT;
export const INSTRUCTION_MAX_LENGTH = 2000;

export interface CollectionExtensionParameters {
  request_id: string;
  topic: string;
  language: string;
  count: number;
  types: string[];
  difficulty_distribution: Record<string, number>;
  has_context: boolean;
  has_upload_context: boolean;
  course_ids: string[];
}

export interface DuplicateOf {
  kind: 'existing' | 'draft' | 'original';
  id: string;
}

export interface ArchiveDraft extends GeneratedQuestion {
  duplicate_of?: DuplicateOf | null;
  target_question?: GeneratedQuestion | null; // gesetzt, wenn der Entwurf eine neue Fassung dieser Frage ist
}

export interface Alternative {
  draft: ArchiveDraft;
  question: GeneratedQuestion;
}

export interface ArchiveDraftsResponse {
  request_id: string;
  drafts: ArchiveDraft[];
  unrevised_count?: number; // markierte Fragen ohne brauchbare neue Fassung
}

export interface ReplaceArchiveQuestionsRequest {
  generated_question_ids: string[];
  changes?: FinalQuestion[];
}

export interface AcceptArchiveDraftsRequest extends ReplaceArchiveQuestionsRequest {
  course_ids?: string[];
}

export interface AcceptArchiveDraftsResponse {
  request_id: string;
  accepted_count: number;
}

export interface DiscardArchiveDraftsResponse {
  request_id: string;
  discarded_count: number;
}

export interface ReplaceArchiveQuestionsResponse {
  request_id: string;
  replaced_count: number;
}
