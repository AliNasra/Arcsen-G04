import { ComponentParams, ComponentRendering, Field } from '@sitecore-content-sdk/nextjs';

export interface CheckListFields {
  /** Section heading (e.g., "Careers", "Entry requirements") */
  Title?: Field<string>;
  /** Optional eyebrow label above the heading */
  Eyebrow?: Field<string>;
  /** Multi-line text field with one list item per line */
  Items?: Field<string>;
}

export type CheckListParams = ComponentParams & {
  /** Optional rendering parameter to override the heading color/style or show a top divider */
  ShowDivider?: string;
}

export interface CheckListProps {
  rendering: ComponentRendering & { params?: CheckListParams };
  params: CheckListParams;
  fields?: CheckListFields;
}