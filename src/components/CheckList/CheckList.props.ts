import {
  ComponentParams,
  ComponentRendering,
  RichTextField,
} from '@sitecore-content-sdk/nextjs';

export type ChecklistFieldKey = 'Departments' | 'Careers' | 'EntryRequirements';

export type ChecklistFields = {
  Departments?: RichTextField;
  Careers?: RichTextField;
  EntryRequirements?: RichTextField;
  [key: string]: RichTextField | undefined;
};

export type ChecklistParams = ComponentParams & {
  /** Optional: limit output to one field ("Departments", "Careers", or "EntryRequirements") */
  FieldName?: ChecklistFieldKey | string;
  /** Optional heading override when displaying a single field */
  Title?: string;
  ShowDivider?: string;
  styles?: string;
  RenderingIdentifier?: string;
};

export type ChecklistProps = {
  rendering: ComponentRendering & { params: ChecklistParams };
  params: ChecklistParams;
  /** Populated automatically from the Data Source item you pick in Page Builder */
  fields: ChecklistFields;
};