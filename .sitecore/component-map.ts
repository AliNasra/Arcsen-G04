// Below are built-in components that are available in the app, it's recommended to keep them as is
import { NextjsContentSdkComponent } from '@sitecore-content-sdk/nextjs';


import { BYOCServerWrapper, FEaaSServerWrapper } from '@sitecore-content-sdk/nextjs';
import { Form } from '@sitecore-content-sdk/nextjs';

// end of built-in import section
import * as UtilityBar from 'src/components/utility-bar/UtilityBar';
import * as Title from 'src/components/title/Title';
import * as StructuredData from 'src/components/structured-data/StructuredData';
import * as StatsBar from 'src/components/stats-bar/StatsBar';
import * as RowSplitter from 'src/components/row-splitter/RowSplitter';
import * as RichText from 'src/components/rich-text/RichText';
import * as Promo from 'src/components/promo/Promo';
import * as PartialDesignDynamicPlaceholder from 'src/components/partial-design-dynamic-placeholder/PartialDesignDynamicPlaceholder';
import * as PageContent from 'src/components/page-content/PageContent';
import * as NavigationBar from 'src/components/navigation-bar/NavigationBar';
import * as Navigation from 'src/components/navigation/Navigation';
import * as LinkList from 'src/components/link-list/LinkList';
import * as Image from 'src/components/image/Image';
import * as Hero from 'src/components/Hero/Hero';
import * as Footer from 'src/components/footer/Footer';
import * as FieldRichText from 'src/components/FieldRichText/FieldRichText';
import * as CTABlock from 'src/components/CTA-Block/CTA-Block';
import * as ContentBlock from 'src/components/content-block/ContentBlock';
import * as Container from 'src/components/container/Container';
import * as ColumnSplitter from 'src/components/column-splitter/ColumnSplitter';
import * as CheckList from 'src/components/CheckList/CheckList';
import * as CarouselBar from 'src/components/CarouselBar/CarouselBar';
import * as CardGallery from 'src/components/CardGallery/CardGallery';
import * as Card from 'src/components/Card/Card';
import * as CampusMap from 'src/components/campus-map/CampusMap';

export const componentMap = new Map<string, NextjsContentSdkComponent>([
  ['BYOCWrapper', BYOCServerWrapper],
  ['FEaaSWrapper', FEaaSServerWrapper],
  ['Form', { ...Form, componentType: 'client' }],
  ['UtilityBar', { ...UtilityBar }],
  ['Title', { ...Title }],
  ['StructuredData', { ...StructuredData }],
  ['StatsBar', { ...StatsBar }],
  ['RowSplitter', { ...RowSplitter }],
  ['RichText', { ...RichText }],
  ['Promo', { ...Promo }],
  ['PartialDesignDynamicPlaceholder', { ...PartialDesignDynamicPlaceholder }],
  ['PageContent', { ...PageContent }],
  ['NavigationBar', { ...NavigationBar }],
  ['Navigation', { ...Navigation, componentType: 'client' }],
  ['LinkList', { ...LinkList }],
  ['Image', { ...Image }],
  ['Hero', { ...Hero, componentType: 'client' }],
  ['Footer', { ...Footer }],
  ['FieldRichText', { ...FieldRichText, componentType: 'client' }],
  ['CTA-Block', { ...CTABlock, componentType: 'client' }],
  ['ContentBlock', { ...ContentBlock, componentType: 'client' }],
  ['Container', { ...Container }],
  ['ColumnSplitter', { ...ColumnSplitter }],
  ['CheckList', { ...CheckList }],
  ['CarouselBar', { ...CarouselBar, componentType: 'client' }],
  ['CardGallery', { ...CardGallery, componentType: 'client' }],
  ['Card', { ...Card, componentType: 'client' }],
  ['CampusMap', { ...CampusMap, componentType: 'client' }],
]);

export default componentMap;
