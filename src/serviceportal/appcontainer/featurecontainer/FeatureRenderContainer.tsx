
import { lazy, Suspense, useEffect, useState } from 'react'
import { useFirestore } from '@n20a/libfsdb';
import { getFirebaseServices } from '@n20a/libauth';

import { BuyEnums, ProfileEnums, ServicesEnums, FaqEnums, AboutEnums, UserManagementEnums } from '../../constants/Feature.ts'
import ErrorBoundary from '../../shared/errorboundary/ErrorBoundary.tsx'
import { Loader } from '../../shared/loader/Loader.tsx'

import './FeatureContainer.css'
import { IFeatureContainer } from './FeatureContainer.tsx'

import { useMainAppContext } from '../../shared/context/hooks/MainAppHooks';
// import {Reorder} from '../../features/buy/reorder/Reorder.tsx'
// import { Buy } from '../../features/buy/buy/Buy.tsx'
import { Help } from '../../shared/help/Help.tsx';
import Faq from '../../features/knowledgebase/Faq.tsx';
import { ITreeNode } from '../../shared/allinterface/entity/ITreeNode.ts';
// Client Features
// import {ClientIdentity} from "../../features/usermanagement/ClientIdentity.tsx"
// import {type IClientIdentityProps} from "../../features/usermanagement/ClientIdentity.tsx"

/** Shown when a feature route has no component yet. */
const FeaturePendingInfo = () => <p>Y will provide information.</p>


const MyProfile = lazy(() => import('../../features/profile/myprofile/MyProfile.tsx'))
const MyActivities = lazy(() => import('../../features/profile/myactivities/MyActivities.tsx'))
const MySubscriptions = lazy(() => import('../../features/profile/mysubscriptions/MySubscriptions.tsx'))
const Wishlist = lazy(() => import('../../features/profile/wishlist/Wishlist.tsx'))

// const Eula = lazy(() => import('../../features/buy/eula/Eula.tsx'))
// const NetZoom = lazy(() => import('../../features/buy/netzoom/NetZoom.tsx'))
// const VisioStencils = lazy(() => import('../../features/buy/visiostencils/VisioStencils.tsx'))

// const RequestVisioStencils = lazy(() => import('../../features/services/requestvisiostencils/RequestVisioStencils.tsx'))
const RequestDeviceModelsContainer = lazy(() => import('../../features/services/requestdevicemodels/RequestDeviceModels.tsx'))
const RequestSupport = lazy(() => import('../../features/services/requestsupport/RequestSupport.tsx'))

const DownloadNetZoom = lazy(() => import('../../features/services/downloadnetzoom/DownloadNetZoom.tsx'))
const TicketExplorerContainer = lazy(() => import('../../features/services/myrequests/MyRequests.tsx'))
const About = lazy(() => import('../../features/about/About.tsx'))

export interface IFeatureRenderContainer {
  allowFeatureToRender?: boolean;
  doNotRenderExplorerTree?: boolean;
  asRightPane?: boolean;
  featureContainerProps: IFeatureContainer;
  selectedNode?: ITreeNode
  treeData?: ITreeNode[];
  handleShowUserMessage: (messageText: string, container?: HTMLDivElement) => void;
}
/* Features that own the whole content area instead of the explorer tree.
   FeatureContainer reads this list to decide which side to render. */
const FeaturesWithOwnLayout: string[] = [
  ProfileEnums.MyProfile,
  ProfileEnums.MyActivities,
  ProfileEnums.MySubscriptions,
  ProfileEnums.Wishlist,
  BuyEnums.EULA,
  BuyEnums.Buy, BuyEnums.Reorder,
  BuyEnums.NetZoom,
  BuyEnums.VisioStencils,
  BuyEnums.Cart,
  BuyEnums.Orders,
  ServicesEnums.RequestSupport,
  ServicesEnums.RequestVisioStencils,
  ServicesEnums.RequestDeviceModels,
  ServicesEnums.MyRequests,
  ServicesEnums.DownloadNetZoom,

  FaqEnums.FAQ,
  UserManagementEnums.UserIdentityManagement,
  AboutEnums.AboutNetZoom,
];

const getAuthToken = async (): Promise<string> => {
    const { auth } = getFirebaseServices();
    const user = auth.currentUser;

    if (!user) {
        throw new Error('No authenticated user');
    }

    return user.getIdToken();
};

/* Renders feature modules dynamically based on featureId.
   Returns null if no matching feature module exists. */
function FeatureRenderContainer(featureRenderContainerProps: IFeatureRenderContainer) {
  const {
    allowFeatureToRender,
    doNotRenderExplorerTree,
    asRightPane,
    featureContainerProps,
    handleShowUserMessage,
    selectedNode: _selectedNode,
    treeData: _treeData
  } = featureRenderContainerProps;

  const mainAppContext = useMainAppContext();

  if (asRightPane && FeaturesWithOwnLayout.includes(featureContainerProps.featureId)) {
    return null;
  }

  const shouldRender = allowFeatureToRender ?? doNotRenderExplorerTree ?? true;
  if (!shouldRender) {
    return null;
  }

  switch (featureContainerProps.featureId) {
    case UserManagementEnums.UserIdentityManagement:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>



          </Suspense>
        </ErrorBoundary>
      );

    case ProfileEnums.MyProfile:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>
            <MyProfile
              uniqueName={'feature-profile-my-profile'}
              featureId={featureContainerProps.featureId}
              headerText={featureContainerProps.headerText}
              handleShowUserMessage={handleShowUserMessage} />
          </Suspense>
        </ErrorBoundary>
      );

    case ProfileEnums.MyActivities:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>
            <MyActivities
              uniqueName={'feature-profile-my-activities'}
              featureId={featureContainerProps.featureId}
              headerText={featureContainerProps.headerText}
              handleShowUserMessage={handleShowUserMessage} />
          </Suspense>
        </ErrorBoundary>
      );

    case ProfileEnums.MySubscriptions:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>
            <MySubscriptions
              uniqueName={'feature-profile-my-subscriptions'}
              featureId={featureContainerProps.featureId}
              headerText={featureContainerProps.headerText}
              handleShowUserMessage={handleShowUserMessage} />
          </Suspense>
        </ErrorBoundary>
      );

    case ProfileEnums.Wishlist:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>
            <Wishlist
              uniqueName={'feature-profile-wishlist'}
              featureId={featureContainerProps.featureId}
              headerText={featureContainerProps.headerText || 'Wishlist'}
              handleShowUserMessage={handleShowUserMessage} />
          </Suspense>
        </ErrorBoundary>
      );


    case BuyEnums.Buy:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>



          </Suspense>
        </ErrorBoundary>
      );

      case BuyEnums.Reorder:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>



          </Suspense>
        </ErrorBoundary>
      );

    case BuyEnums.EULA:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>



          </Suspense>
        </ErrorBoundary>
      );

    case BuyEnums.NetZoom:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>



          </Suspense>
        </ErrorBoundary>
      );

    case BuyEnums.VisioStencils:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>



          </Suspense>
        </ErrorBoundary>
      );


     case ServicesEnums.MyRequests:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>
            <TicketExplorerContainer uniqueName={'request-support'} headerText={featureContainerProps.headerText ?? "Service Request"} />
          </Suspense>
        </ErrorBoundary>
      );

    case ServicesEnums.RequestSupport:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>
            <RequestSupport
              uniqueName={'feature-request-support'}
              featureId={featureContainerProps.featureId}
              headerText={"Request Support"} />
          </Suspense>
        </ErrorBoundary>
      );

    case ServicesEnums.RequestVisioStencils:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>



          </Suspense>
        </ErrorBoundary>
      );

    case ServicesEnums.RequestDeviceModels:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>
            <RequestDeviceModelsContainer formData={{ searchText: "", AndOr: "AND", Mfg: "", EqType: "", ProdNo: "", MoreInfo: "" }}
              onSearchClick={function (searchText?: string, AndOr?: 'AND' | 'OR', mfg?: string, eqtype?: string, pno?: string): void {
                throw new Error('Function not implemented.')
              }} />
          </Suspense>
        </ErrorBoundary>
      );

    case ServicesEnums.DownloadNetZoom:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>
            <DownloadNetZoom
              uniqueName={'feature-download-netzoom'}
              featureId={featureContainerProps.featureId}
              headerText={featureContainerProps.headerText}
              handleShowUserMessage={handleShowUserMessage} />
          </Suspense>
        </ErrorBoundary>
      );

    case FaqEnums.FAQ:
      return (
        <ErrorBoundary>
          <Faq />
        </ErrorBoundary>
      );

    case AboutEnums.AboutNetZoom:
      return (
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>
            <About />
          </Suspense>
        </ErrorBoundary>
      );

    default:
      return <FeaturePendingInfo />;
  }
}

export { FeatureRenderContainer, FeaturesWithOwnLayout }
