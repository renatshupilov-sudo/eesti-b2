import type { ComponentType } from 'react';
import type { ExerciseType } from '../types/content';
import type { ExerciseViewProps } from './types';
import { DragDropExercise } from './drag-drop/DragDropExercise';
import { DropdownExercise } from './dropdown/DropdownExercise';
import { FillGapsExercise } from './fill-gaps/FillGapsExercise';
import { MultipleChoiceExercise } from './multiple-choice/MultipleChoiceExercise';
import { SentenceBuilderExercise } from './sentence-builder/SentenceBuilderExercise';
import { MatchingExercise } from './matching/MatchingExercise';

/** Adding a new exercise type = add its schema, evaluator branch and one entry here. */
export const exerciseViews: { [T in ExerciseType]: ComponentType<ExerciseViewProps<T>> } = {
  'drag-drop': DragDropExercise,
  dropdown: DropdownExercise,
  'fill-gaps': FillGapsExercise,
  'multiple-choice': MultipleChoiceExercise,
  'sentence-builder': SentenceBuilderExercise,
  matching: MatchingExercise,
};
