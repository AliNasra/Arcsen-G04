import type {
  Field,
  RichTextField,
  LinkField,
  ComponentParams,
  ComponentRendering,
} from '@sitecore-content-sdk/nextjs';

export interface CtaBlockFields {
  Eyebrow?: Field<string>;
  Title?: Field<string>;
  Content?: RichTextField;
  ButtonLink?: LinkField;
  EndText?: Field<string>;
}

export interface CtaBlockProps {
  rendering: ComponentRendering & { params: ComponentParams };
  params: ComponentParams;
  fields: CtaBlockFields;
}