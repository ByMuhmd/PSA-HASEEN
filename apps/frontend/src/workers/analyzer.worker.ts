import { evaluatePassword } from '../services/feedbackComposer';
import type { PasswordAssessmentResult } from '../types/assessment';

export interface WorkerAnalyzeRequest {
  id: number;
  password: string;
}

export interface WorkerAnalyzeResponse {
  id: number;
  result: PasswordAssessmentResult;
}

self.onmessage = (event: MessageEvent<WorkerAnalyzeRequest>) => {
  const { id, password } = event.data;
  const result = evaluatePassword(password);
  const response: WorkerAnalyzeResponse = { id, result };
  self.postMessage(response);
};
