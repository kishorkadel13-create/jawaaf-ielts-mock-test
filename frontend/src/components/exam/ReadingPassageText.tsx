import React, { useMemo } from 'react';
import { renderMatchingHeadingPassage, type MatchingHeadingZoneGroup } from '../../utils/matchingHeadings';
const MATCHING_HEADING_DRAG_TYPE = 'application/x-jawaaf-reading-heading';

type MatchingHeadingDragPayload = {
  groupId: string;
  optionValue: string;
  sourceQuestionId: string | null;
};

const readMatchingHeadingDragPayload = (dataTransfer: DataTransfer): MatchingHeadingDragPayload | null => {
  try {
    const raw = dataTransfer.getData(MATCHING_HEADING_DRAG_TYPE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.groupId || !parsed?.optionValue) return null;
    return {
      groupId: String(parsed.groupId),
      optionValue: String(parsed.optionValue),
      sourceQuestionId: parsed.sourceQuestionId ? String(parsed.sourceQuestionId) : null,
    };
  } catch {
    return null;
  }
};

const autoScrollAtPointer = (panel: HTMLElement | null, clientY: number) => {
  if (!panel) return;
  const rect = panel.getBoundingClientRect();
  const edge = 64;
  if (clientY < rect.top + edge) panel.scrollBy({ top: -18, behavior: 'auto' });
  else if (clientY > rect.bottom - edge) panel.scrollBy({ top: 18, behavior: 'auto' });
};

export type PassageClickHandler = (event: React.MouseEvent<HTMLDivElement>) => void;

export const ReadingPassageText = React.memo(({
  passage,
  passageId,
  clickHandlerRef,
  zones,
  passagePanelRef,
  onZoneClick,
  onZoneDrop,
  onHeadingDragStart,
}: {
  passage: string;
  passageId: string;
  clickHandlerRef: React.MutableRefObject<PassageClickHandler>;
  zones: MatchingHeadingZoneGroup[];
  passagePanelRef: React.RefObject<HTMLDivElement | null>;
  onZoneClick: (questionId: string, groupId: string, optionValue: string) => void;
  onZoneDrop: (questionId: string, groupId: string, payload: MatchingHeadingDragPayload) => void;
  onHeadingDragStart: () => void;
}) => {
  const { html } = useMemo(() => renderMatchingHeadingPassage(passage, zones), [passage, zones]);
  // Keep the dangerouslySetInnerHTML payload stable when the parent updates UI
  // state (for example, after mouseup opens the selection toolbar). A fresh
  // payload object makes React replace the passage subtree and breaks the
  // browser's native Selection anchor/focus boundaries.
  const passageMarkup = useMemo(() => ({ __html: html }), [html]);
  return (
    <div
      data-annotation-root-id={passageId}
      className="ielts-passage mx-auto max-w-3xl select-text font-sans text-[16px] leading-[1.62] text-black sm:text-[17px]"
      onClick={(event) => {
        const zone = (event.target as Element).closest<HTMLElement>('[data-passage-matching-zone]');
        if (zone) {
          onZoneClick(zone.dataset.passageMatchingZone || '', zone.dataset.matchingHeadingGroup || '', zone.dataset.matchingHeadingOption || '');
          return;
        }
        clickHandlerRef.current(event);
      }}
      onDragStart={(event) => {
        const zone = (event.target as Element).closest<HTMLElement>('[data-passage-matching-zone][draggable="true"]');
        if (!zone) return;
        const payload: MatchingHeadingDragPayload = {
          groupId: zone.dataset.matchingHeadingGroup || '',
          optionValue: zone.dataset.matchingHeadingOption || '',
          sourceQuestionId: zone.dataset.passageMatchingZone || null,
        };
        if (!payload.groupId || !payload.optionValue || !payload.sourceQuestionId) return;
        event.dataTransfer.setData(MATCHING_HEADING_DRAG_TYPE, JSON.stringify(payload));
        event.dataTransfer.setData('text/plain', zone.dataset.matchingHeadingDisplay || payload.optionValue);
        event.dataTransfer.effectAllowed = 'move';
        onHeadingDragStart();
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(MATCHING_HEADING_DRAG_TYPE)) return;
        const zone = (event.target as Element).closest<HTMLElement>('[data-passage-matching-zone]');
        if (!zone) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        zone.setAttribute('data-drop-active', 'true');
        autoScrollAtPointer(passagePanelRef.current, event.clientY);
      }}
      onDragLeave={(event) => {
        const zone = (event.target as Element).closest<HTMLElement>('[data-passage-matching-zone]');
        zone?.removeAttribute('data-drop-active');
      }}
      onDrop={(event) => {
        const zone = (event.target as Element).closest<HTMLElement>('[data-passage-matching-zone]');
        if (!zone) return;
        event.preventDefault();
        zone.removeAttribute('data-drop-active');
        const payload = readMatchingHeadingDragPayload(event.dataTransfer);
        if (payload) {
          onZoneDrop(zone.dataset.passageMatchingZone || '', zone.dataset.matchingHeadingGroup || '', payload);
        }
      }}
      onDragEnd={(event) => {
        (event.currentTarget as HTMLElement).querySelectorAll('[data-drop-active]').forEach((zone) => zone.removeAttribute('data-drop-active'));
      }}
      dangerouslySetInnerHTML={passageMarkup}
    />
  );
});
