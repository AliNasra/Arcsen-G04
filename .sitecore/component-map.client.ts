// Client-safe component map for App Router
import { NextjsContentSdkComponent } from '@sitecore-content-sdk/nextjs';


import { BYOCClientWrapper, FEaaSClientWrapper } from '@sitecore-content-sdk/nextjs';
import { Form } from '@sitecore-content-sdk/nextjs';

// end of built-in import section
import * as Navigation from 'src/components/navigation/Navigation';
import * as Hero from 'src/components/Hero/Hero';
import * as FieldRichText from 'src/components/FieldRichText/FieldRichText';
import * as CTABlock from 'src/components/CTA-Block/CTA-Block';
import * as ContentBlock from 'src/components/content-block/ContentBlock';
import * as CampusMap from 'src/components/campus-map/CampusMap';
import * as CarouselBar from 'src/components/CarouselBar/CarouselBar';
import * as CardGallery from 'src/components/CardGallery/CardGallery';
import * as Card from 'src/components/Card/Card';

export const componentMap = new Map<string, NextjsContentSdkComponent>([
  ['BYOCWrapper', BYOCClientWrapper],
  ['FEaaSWrapper', FEaaSClientWrapper],
  ['Form', Form],
  ['Navigation', { ...Navigation }],
  ['Hero', { ...Hero }],
  ['FieldRichText', { ...FieldRichText }],
  ['CTA-Block', { ...CTABlock }],
  ['ContentBlock', { ...ContentBlock }],
  ['CampusMap', { ...CampusMap }],
  ['CarouselBar', { ...CarouselBar }],
  ['CardGallery', { ...CardGallery }],
  ['Card', { ...Card }],
]);

export default componentMap;
