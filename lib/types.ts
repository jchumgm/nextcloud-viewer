export interface CalendarInfo {
  displayName: string;
  color: string;
  ownerDisplayName?: string;
  syncToken?: string;
  ctag?: string;
}

export interface DateTimeParts {
  y: number;
  m: number; // 1-12
  d: number; // 1-31
  h: number; // 0-23
  mi: number; // 0-59
}

export interface CalendarEvent {
  uid: string;
  summary: string;
  description?: string;
  location?: string;
  status?: string;
  organizerCn?: string;
  organizerEmail?: string;
  allDay: boolean;
  tzid?: string;
  startParts: DateTimeParts;
  endParts: DateTimeParts;
  startDay: number; // YYYYMMDD integer
  endDay: number; // YYYYMMDD integer (exclusive semantics handled by caller)
  endIsMidnight: boolean;
  etag?: string;
  href?: string;
}

export interface CalendarSnapshot {
  changed: boolean;
  calendar: CalendarInfo;
  ctag?: string;
  generatedAt: string;
  window: { start: DateTimeParts; end: DateTimeParts };
  events: CalendarEvent[];
  error?: string;
}
