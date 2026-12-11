import { initialClassicMode } from './lib/classicNavigation';
import Ionicons from '@expo/vector-icons/Ionicons';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
// reanimated 4.x needs a native worklets module that's not in your Expo Go
// build. We only used it for two cosmetic entrance animations — cheaper to
// drop the dep than fight it. Re-add via a dev build later if you want.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { buildPrompts, generateAvatar, genCacheKey } from './lib/imageGen';
import { analyzeDollFromImage } from './lib/dollVision';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import {
  Alert,
  Animated,
  Dimensions,
  Image,
  ImageBackground,
  ImageSourcePropType,
  Modal,
  PanResponder,
  Pressable,
  GestureResponderEvent,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MatchThreeLevel, type MatchCompletionBonus } from './components/MatchThreeLevel';
import { MATCH_LEVELS, type MatchLevel } from './data/matchLevels';
import {
  MATERIALS,
  STUDIO_RECIPES,
  WESTERN_LEVEL_RECIPE_IDS,
  addEconomyReward,
  campaignForRecipe,
  canCraftRecipe,
  craftRecipe,
  createInitialEconomyState,
  normalizeEconomyState,
  recipeToGlowItem,
  type EconomyState,
  type MaterialId,
  type MaterialWallet,
  type StudioRecipe,
} from './data/economy';

import {
  CLIQUE_MEMBERS,
  GLOW_ITEMS,
  STORY_ARCS,
  STREAK_REWARDS,
  type GlowBar,
  type GlowItem,
} from './data/gameContent';

// ─── Assets ──────────────────────────────────────────────────────────────────

const CLOSET_LOOKS: Record<string, ImageSourcePropType> = {
  starter: require('./assets/closet/starter-rough.png'),
  sports:  require('./assets/closet/sports-bra.png'),
  makeup:  require('./assets/closet/soft-makeup.png'),
  leopard: require('./assets/closet/leopard-thong.png'),
  valentine: require('./assets/closet/pink-heart-set.png'),
  heels:   require('./assets/closet/red-heels.png'),
  bodyChain: require('./assets/closet/body-chain.png'),
};
const LUCY_MODEL_REFERENCE = require('./assets/generated/flux/lucy-breakup-starter-card.webp');
const LUCY_MODEL_URI = typeof Image.resolveAssetSource === 'function'
  ? Image.resolveAssetSource(LUCY_MODEL_REFERENCE)?.uri
  : undefined;
const TEMPLATE_STUDIO_REFERENCE = require('./assets/studio/template-studio-reference.png') as ImageSourcePropType;
const LUCY_ANIMATED_AVATAR = require('./assets/studio/mannequins/lucy-pose-01-realistic-retouch-v1.png') as ImageSourcePropType;
const STUDIO_MODEL_RIG_ART = {
  lucy: {
    pose01: {
      blinkClosedPatch: require('./assets/studio/model-rigs/lucy/pose-01/front/blink-eye-patch-generated-v4.png') as ImageSourcePropType,
      mouthSoftOpen: require('./assets/studio/model-rigs/lucy/pose-01/front/mouth-soft-open-v2.png') as ImageSourcePropType,
      hairIdleHighlight: require('./assets/studio/model-rigs/lucy/pose-01/front/hair-idle-highlight-v2.png') as ImageSourcePropType,
    },
  },
} as const;
const STUDIO_PRODUCT_ART = {
  flannel: require('./assets/studio/product-cutouts/icon-01.png') as ImageSourcePropType,
  denimShirt: require('./assets/studio/product-cutouts/icon-02.png') as ImageSourcePropType,
  shorts: require('./assets/studio/product-cutouts/icon-03.png') as ImageSourcePropType,
  cowPrint: require('./assets/studio/product-cutouts/icon-05.png') as ImageSourcePropType,
  aviators: require('./assets/studio/product-cutouts/icon-06.png') as ImageSourcePropType,
  buckle: require('./assets/studio/product-cutouts/icon-07.png') as ImageSourcePropType,
  denimJacket: require('./assets/studio/product-cutouts/icon-08.png') as ImageSourcePropType,
  hat: require('./assets/studio/product-cutouts/icon-09.png') as ImageSourcePropType,
  boot: require('./assets/studio/product-cutouts/icon-10.png') as ImageSourcePropType,
  bandana: require('./assets/studio/product-cutouts/icon-11.png') as ImageSourcePropType,
  westernShirt: require('./assets/studio/product-cutouts/icon-12.png') as ImageSourcePropType,
  pocket: require('./assets/studio/product-cutouts/icon-13.png') as ImageSourcePropType,
  belt: require('./assets/studio/product-cutouts/icon-14.png') as ImageSourcePropType,
  bolo: require('./assets/studio/product-cutouts/icon-15.png') as ImageSourcePropType,
  fringeJacket: require('./assets/studio/product-cutouts/icon-16.png') as ImageSourcePropType,
  purse: require('./assets/studio/product-cutouts/icon-17.png') as ImageSourcePropType,
  badge: require('./assets/studio/product-cutouts/icon-18.png') as ImageSourcePropType,
  patch: require('./assets/studio/product-cutouts/icon-19.png') as ImageSourcePropType,
  studdedBoot: require('./assets/studio/product-cutouts/icon-20.png') as ImageSourcePropType,
  cami: require('./assets/studio/product-cutouts/icon-23.png') as ImageSourcePropType,
  blueBandana: require('./assets/studio/product-cutouts/icon-24.png') as ImageSourcePropType,
  bootcutJeans: require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-low-rise-bootcut-jeans.png') as ImageSourcePropType,
  blackJeans: require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-black-skinny-jeans.png') as ImageSourcePropType,
  blackMiniSkirt: require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-black-leather-mini.png') as ImageSourcePropType,
  pinkMiniSkirt: require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-pink-micro-mini-skirt-card.png') as ImageSourcePropType,
} as const;
const STUDIO_LAYER_ART = {
  cowPrintDress: require('./assets/studio/layers/body-01/pose-01/mapped/outerwear/cow-print-dress.png') as ImageSourcePropType,
  redFlannelShirt: require('./assets/studio/layers/body-01/pose-01/mapped/outerwear/red-flannel-shirt.png') as ImageSourcePropType,
  daisyDukes: require('./assets/studio/layers/body-01/pose-01/mapped/outerwear/daisy-dukes.png') as ImageSourcePropType,
  denimVest: require('./assets/studio/layers/body-01/pose-01/mapped/outerwear/denim-vest.png') as ImageSourcePropType,
  cowboyBoots: require('./assets/studio/layers/body-01/pose-01/mapped/outerwear/cowboy-boots.png') as ImageSourcePropType,
  cowboyHat: require('./assets/studio/layers/body-01/pose-01/mapped/outerwear/cowboy-hat.png') as ImageSourcePropType,
  creamLaceSet: require('./assets/studio/layers/body-01/pose-01/mapped/underwear/cream-lace-set.png') as ImageSourcePropType,
  roseLaceSet: require('./assets/studio/layers/body-01/pose-01/mapped/underwear/rose-lace-set.png') as ImageSourcePropType,
  blackSportSet: require('./assets/studio/layers/body-01/pose-01/mapped/underwear/black-sport-set.png') as ImageSourcePropType,
  redRodeoSet: require('./assets/studio/layers/body-01/pose-01/mapped/underwear/red-rodeo-set.png') as ImageSourcePropType,
  denimSleepSet: require('./assets/studio/layers/body-01/pose-01/mapped/underwear/denim-sleep-set.png') as ImageSourcePropType,
  cowPrintSet: require('./assets/studio/layers/body-01/pose-01/mapped/underwear/cow-print-set.png') as ImageSourcePropType,
} as const;
const STUDIO_UNDERWEAR_PRODUCT_ART = {
  creamLaceSet: require('./assets/studio/layers/body-01/pose-01/underwear/cream-lace-set.png') as ImageSourcePropType,
  roseLaceSet: require('./assets/studio/layers/body-01/pose-01/underwear/rose-lace-set.png') as ImageSourcePropType,
  blackSportSet: require('./assets/studio/layers/body-01/pose-01/underwear/black-sport-set.png') as ImageSourcePropType,
  redRodeoSet: require('./assets/studio/layers/body-01/pose-01/underwear/red-rodeo-set.png') as ImageSourcePropType,
  denimSleepSet: require('./assets/studio/layers/body-01/pose-01/underwear/denim-sleep-set.png') as ImageSourcePropType,
  cowPrintSet: require('./assets/studio/layers/body-01/pose-01/underwear/cow-print-set.png') as ImageSourcePropType,
} as const;
const STUDIO_FITTED_AVATAR_ART = {
  cowPrintDress: require('./assets/studio/fitted/body-01/pose-01/outerwear/cow-print-dress.png') as ImageSourcePropType,
  redFlannelShirt: require('./assets/studio/fitted/body-01/pose-01/outerwear/red-flannel-shirt.png') as ImageSourcePropType,
  daisyDukes: require('./assets/studio/fitted/body-01/pose-01/outerwear/daisy-dukes.png') as ImageSourcePropType,
  denimVest: require('./assets/studio/fitted/body-01/pose-01/outerwear/denim-vest.png') as ImageSourcePropType,
  cowboyBoots: require('./assets/studio/fitted/body-01/pose-01/outerwear/cowboy-boots.png') as ImageSourcePropType,
  blackSportSet: require('./assets/studio/fitted/body-01/pose-01/underwear/black-sport-set.png') as ImageSourcePropType,
} as const;
const STUDIO_FITTED_LAYER_ART = {
  cowPrintDress: require('./assets/studio/fitted-layers/body-01/pose-01/outerwear/cow-print-dress.png') as ImageSourcePropType,
  redFlannelShirt: require('./assets/studio/fitted-layers/body-01/pose-01/outerwear/red-flannel-shirt.png') as ImageSourcePropType,
  daisyDukes: require('./assets/studio/fitted-layers/body-01/pose-01/outerwear/daisy-dukes.png') as ImageSourcePropType,
  denimVest: require('./assets/studio/fitted-layers/body-01/pose-01/outerwear/denim-vest.png') as ImageSourcePropType,
  cowboyBoots: require('./assets/studio/fitted-layers/body-01/pose-01/outerwear/cowboy-boots.png') as ImageSourcePropType,
  cowboyHat: require('./assets/studio/layers/body-01/pose-01/mapped/outerwear/cowboy-hat.png') as ImageSourcePropType,
  blackSportSet: require('./assets/studio/fitted-layers/body-01/pose-01/underwear/black-sport-set.png') as ImageSourcePropType,
  blackSportBra: require('./assets/studio/fitted-layers/body-01/pose-01/underwear/black-sport-bra.png') as ImageSourcePropType,
  blackBoyshortPanty: require('./assets/studio/fitted-layers/body-01/pose-01/underwear/black-boyshort-panty.png') as ImageSourcePropType,
} as const;
const STUDIO_GENERATED_FITTED_LAYER_ART = {
  sunsetDenimMiniDress: require('./assets/studio/fitted-layers/body-01/pose-01/generated/sunset-denim-mini-dress.png') as ImageSourcePropType,
  rubyPlaidMiniDress: require('./assets/studio/fitted-layers/body-01/pose-01/generated/ruby-plaid-mini-dress.png') as ImageSourcePropType,
  ivoryLaceMiniDress: require('./assets/studio/fitted-layers/body-01/pose-01/generated/ivory-lace-mini-dress.png') as ImageSourcePropType,
  midnightRhinestoneMiniDress: require('./assets/studio/fitted-layers/body-01/pose-01/generated/midnight-rhinestone-mini-dress.png') as ImageSourcePropType,
  roseSatinMiniDress: require('./assets/studio/fitted-layers/body-01/pose-01/generated/rose-satin-mini-dress.png') as ImageSourcePropType,
  silverStageMiniDress: require('./assets/studio/fitted-layers/body-01/pose-01/generated/silver-stage-mini-dress.png') as ImageSourcePropType,
  turquoiseRodeoMiniDress: require('./assets/studio/fitted-layers/body-01/pose-01/generated/turquoise-rodeo-mini-dress.png') as ImageSourcePropType,
  blackVelvetMiniDress: require('./assets/studio/fitted-layers/body-01/pose-01/generated/black-velvet-mini-dress.png') as ImageSourcePropType,
  washedDenimTieTop: require('./assets/studio/fitted-layers/body-01/pose-01/generated/washed-denim-tie-top.png') as ImageSourcePropType,
  creamPearlSnapTieTop: require('./assets/studio/fitted-layers/body-01/pose-01/generated/cream-pearl-snap-tie-top.png') as ImageSourcePropType,
  blackSatinTieTop: require('./assets/studio/fitted-layers/body-01/pose-01/generated/black-satin-tie-top.png') as ImageSourcePropType,
  roseFloralTieTop: require('./assets/studio/fitted-layers/body-01/pose-01/generated/rose-floral-tie-top.png') as ImageSourcePropType,
  turquoiseTieTop: require('./assets/studio/fitted-layers/body-01/pose-01/generated/turquoise-tie-top.png') as ImageSourcePropType,
  rhinestoneWhiteTieTop: require('./assets/studio/fitted-layers/body-01/pose-01/generated/rhinestone-white-tie-top.png') as ImageSourcePropType,
  darkDenimDaisyDukes: require('./assets/studio/fitted-layers/body-01/pose-01/generated/dark-denim-daisy-dukes.png') as ImageSourcePropType,
  cowhideDaisyDukes: require('./assets/studio/fitted-layers/body-01/pose-01/generated/cowhide-daisy-dukes.png') as ImageSourcePropType,
  blackLeatherShorts: require('./assets/studio/fitted-layers/body-01/pose-01/generated/black-leather-shorts.png') as ImageSourcePropType,
  pinkSatinMiniSkirt: require('./assets/studio/fitted-layers/body-01/pose-01/generated/pink-satin-mini-skirt.png') as ImageSourcePropType,
  silverRhinestoneSkirt: require('./assets/studio/fitted-layers/body-01/pose-01/generated/silver-rhinestone-skirt.png') as ImageSourcePropType,
  redPlaidMiniSkirt: require('./assets/studio/fitted-layers/body-01/pose-01/generated/red-plaid-mini-skirt.png') as ImageSourcePropType,
  midnightBootcutPants: require('./assets/studio/fitted-layers/body-01/pose-01/generated/midnight-bootcut-pants.png') as ImageSourcePropType,
  indigoBootcutPants: require('./assets/studio/fitted-layers/body-01/pose-01/generated/indigo-bootcut-pants.png') as ImageSourcePropType,
  lightWashDenimVest: require('./assets/studio/fitted-layers/body-01/pose-01/generated/light-wash-denim-vest.png') as ImageSourcePropType,
  tanFringeJacket: require('./assets/studio/fitted-layers/body-01/pose-01/generated/tan-fringe-jacket.png') as ImageSourcePropType,
  blackMotoVest: require('./assets/studio/fitted-layers/body-01/pose-01/generated/black-moto-vest.png') as ImageSourcePropType,
  whiteRhinestoneVest: require('./assets/studio/fitted-layers/body-01/pose-01/generated/white-rhinestone-vest.png') as ImageSourcePropType,
  blackStuddedBoots: require('./assets/studio/fitted-layers/body-01/pose-01/generated/black-studded-boots.png') as ImageSourcePropType,
  whiteRodeoBoots: require('./assets/studio/fitted-layers/body-01/pose-01/generated/white-rodeo-boots.png') as ImageSourcePropType,
  pinkCowgirlBoots: require('./assets/studio/fitted-layers/body-01/pose-01/generated/pink-cowgirl-boots.png') as ImageSourcePropType,
  turquoiseCowgirlBoots: require('./assets/studio/fitted-layers/body-01/pose-01/generated/turquoise-cowgirl-boots.png') as ImageSourcePropType,
  strawCowboyHat: require('./assets/studio/fitted-layers/body-01/pose-01/generated/straw-cowboy-hat.png') as ImageSourcePropType,
  blackFeltCowboyHat: require('./assets/studio/fitted-layers/body-01/pose-01/generated/black-felt-cowboy-hat.png') as ImageSourcePropType,
  whiteRodeoHat: require('./assets/studio/fitted-layers/body-01/pose-01/generated/white-rodeo-hat.png') as ImageSourcePropType,
  whiteSportBra: require('./assets/studio/fitted-layers/body-01/pose-01/generated/white-sport-bra.png') as ImageSourcePropType,
  roseSportBra: require('./assets/studio/fitted-layers/body-01/pose-01/generated/rose-sport-bra.png') as ImageSourcePropType,
  cowPrintSportBra: require('./assets/studio/fitted-layers/body-01/pose-01/generated/cow-print-sport-bra.png') as ImageSourcePropType,
  rhinestoneSportBra: require('./assets/studio/fitted-layers/body-01/pose-01/generated/rhinestone-sport-bra.png') as ImageSourcePropType,
  blackLaceBra: require('./assets/studio/fitted-layers/body-01/pose-01/generated/black-lace-bra.png') as ImageSourcePropType,
  whiteBoyshortPanty: require('./assets/studio/fitted-layers/body-01/pose-01/generated/white-boyshort-panty.png') as ImageSourcePropType,
  roseBoyshortPanty: require('./assets/studio/fitted-layers/body-01/pose-01/generated/rose-boyshort-panty.png') as ImageSourcePropType,
  cowPrintBoyshortPanty: require('./assets/studio/fitted-layers/body-01/pose-01/generated/cow-print-boyshort-panty.png') as ImageSourcePropType,
  blackStringPanty: require('./assets/studio/fitted-layers/body-01/pose-01/generated/black-string-panty.png') as ImageSourcePropType,
  rhinestoneStringPanty: require('./assets/studio/fitted-layers/body-01/pose-01/generated/rhinestone-string-panty.png') as ImageSourcePropType,
} as const;
const STUDIO_REGENERATED_FITTED_LAYER_ART: Record<string, ImageSourcePropType> = {
  'fit-black-felt-cowboy-hat': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-black-felt-cowboy-hat.png') as ImageSourcePropType,
  'fit-black-lace-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-black-lace-bra.png') as ImageSourcePropType,
  'fit-black-leather-shorts': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-black-leather-shorts.png') as ImageSourcePropType,
  'fit-black-moto-vest': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-black-moto-vest.png') as ImageSourcePropType,
  'fit-black-satin-tie-top': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-black-satin-tie-top.png') as ImageSourcePropType,
  'fit-black-string-panty': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-black-string-panty.png') as ImageSourcePropType,
  'fit-black-studded-boots': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-black-studded-boots.png') as ImageSourcePropType,
  'fit-black-velvet-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-black-velvet-mini-dress.png') as ImageSourcePropType,
  'fit-cow-print-boyshort-panty': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-cow-print-boyshort-panty.png') as ImageSourcePropType,
  'fit-cow-print-sport-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-cow-print-sport-bra.png') as ImageSourcePropType,
  'fit-cowhide-daisy-dukes': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-cowhide-daisy-dukes.png') as ImageSourcePropType,
  'fit-cream-pearl-snap-tie-top': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-cream-pearl-snap-tie-top.png') as ImageSourcePropType,
  'fit-dark-denim-daisy-dukes': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-dark-denim-daisy-dukes.png') as ImageSourcePropType,
  'fit-indigo-bootcut-pants': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-indigo-bootcut-pants.png') as ImageSourcePropType,
  'fit-ivory-lace-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-ivory-lace-mini-dress.png') as ImageSourcePropType,
  'fit-light-wash-denim-vest': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-light-wash-denim-vest.png') as ImageSourcePropType,
  'fit-midnight-bootcut-pants': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-midnight-bootcut-pants.png') as ImageSourcePropType,
  'fit-midnight-rhinestone-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-midnight-rhinestone-mini-dress.png') as ImageSourcePropType,
  'fit-pink-cowgirl-boots': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-pink-cowgirl-boots.png') as ImageSourcePropType,
  'fit-pink-satin-mini-skirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-pink-satin-mini-skirt.png') as ImageSourcePropType,
  'fit-red-plaid-mini-skirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-red-plaid-mini-skirt.png') as ImageSourcePropType,
  'fit-rhinestone-sport-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-rhinestone-sport-bra.png') as ImageSourcePropType,
  'fit-rhinestone-string-panty': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-rhinestone-string-panty.png') as ImageSourcePropType,
  'fit-rhinestone-white-tie-top': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-rhinestone-white-tie-top.png') as ImageSourcePropType,
  'fit-rose-boyshort-panty': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-rose-boyshort-panty.png') as ImageSourcePropType,
  'fit-rose-floral-tie-top': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-rose-floral-tie-top.png') as ImageSourcePropType,
  'fit-rose-satin-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-rose-satin-mini-dress.png') as ImageSourcePropType,
  'fit-rose-sport-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-rose-sport-bra.png') as ImageSourcePropType,
  'fit-ruby-plaid-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-ruby-plaid-mini-dress.png') as ImageSourcePropType,
  'fit-silver-rhinestone-skirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-silver-rhinestone-skirt.png') as ImageSourcePropType,
  'fit-silver-stage-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-silver-stage-mini-dress.png') as ImageSourcePropType,
  'fit-straw-cowboy-hat': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-straw-cowboy-hat.png') as ImageSourcePropType,
  'fit-sunset-denim-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-sunset-denim-mini-dress.png') as ImageSourcePropType,
  'fit-tan-fringe-jacket': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-tan-fringe-jacket.png') as ImageSourcePropType,
  'fit-turquoise-cowgirl-boots': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-turquoise-cowgirl-boots.png') as ImageSourcePropType,
  'fit-turquoise-rodeo-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-turquoise-rodeo-mini-dress.png') as ImageSourcePropType,
  'fit-turquoise-tie-top': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-turquoise-tie-top.png') as ImageSourcePropType,
  'fit-washed-denim-tie-top': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-washed-denim-tie-top.png') as ImageSourcePropType,
  'fit-white-boyshort-panty': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-white-boyshort-panty.png') as ImageSourcePropType,
  'fit-white-rhinestone-vest': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-white-rhinestone-vest.png') as ImageSourcePropType,
  'fit-white-rodeo-boots': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-white-rodeo-boots.png') as ImageSourcePropType,
  'fit-white-rodeo-hat': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-white-rodeo-hat.png') as ImageSourcePropType,
  'fit-white-sport-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/fit-white-sport-bra.png') as ImageSourcePropType,
  'layer-black-boyshort-panty': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-black-boyshort-panty.png') as ImageSourcePropType,
  'layer-black-sport-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-black-sport-bra.png') as ImageSourcePropType,
  'layer-black-sport-set': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-black-sport-set.png') as ImageSourcePropType,
  'layer-blue-lace-cami': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-blue-lace-cami.png') as ImageSourcePropType,
  'layer-cow-print-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-cow-print-dress.png') as ImageSourcePropType,
  'layer-cow-print-set': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-cow-print-set.png') as ImageSourcePropType,
  'layer-cowboy-boots': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-cowboy-boots.png') as ImageSourcePropType,
  'layer-cowboy-hat': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-cowboy-hat.png') as ImageSourcePropType,
  'layer-cream-lace-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-cream-lace-bra.png') as ImageSourcePropType,
  'layer-cream-lace-panty': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-cream-lace-panty.png') as ImageSourcePropType,
  'layer-cream-lace-set': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-cream-lace-set.png') as ImageSourcePropType,
  'layer-daisy-dukes': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-daisy-dukes.png') as ImageSourcePropType,
  'layer-denim-mini-skirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-denim-mini-skirt.png') as ImageSourcePropType,
  'layer-denim-sleep-set': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-denim-sleep-set.png') as ImageSourcePropType,
  'layer-denim-vest': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-denim-vest.png') as ImageSourcePropType,
  'layer-fringe-suede-jacket': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-fringe-suede-jacket.png') as ImageSourcePropType,
  'layer-pearl-snap-shirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-pearl-snap-shirt.png') as ImageSourcePropType,
  'layer-red-flannel-shirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-red-flannel-shirt.png') as ImageSourcePropType,
  'layer-red-rodeo-set': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-red-rodeo-set.png') as ImageSourcePropType,
  'layer-rhinestone-slip-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-rhinestone-slip-dress.png') as ImageSourcePropType,
  'layer-rose-lace-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-rose-lace-bra.png') as ImageSourcePropType,
  'layer-rose-lace-panty': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-rose-lace-panty.png') as ImageSourcePropType,
  'layer-rose-lace-set': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-rose-lace-set.png') as ImageSourcePropType,
  'layer-studded-ankle-boots': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/layer-studded-ankle-boots.png') as ImageSourcePropType,
  'variant-black-bootcut-jeans': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-black-bootcut-jeans.png') as ImageSourcePropType,
  'variant-black-lace-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-black-lace-bra.png') as ImageSourcePropType,
  'variant-black-leather-daisy-dukes': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-black-leather-daisy-dukes.png') as ImageSourcePropType,
  'variant-black-leather-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-black-leather-mini-dress.png') as ImageSourcePropType,
  'variant-black-leather-mini-skirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-black-leather-mini-skirt.png') as ImageSourcePropType,
  'variant-black-satin-tied-shirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-black-satin-tied-shirt.png') as ImageSourcePropType,
  'variant-black-string-panty': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-black-string-panty.png') as ImageSourcePropType,
  'variant-champagne-pearl-balconette': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-champagne-pearl-balconette.png') as ImageSourcePropType,
  'variant-champagne-pearl-tied-shirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-champagne-pearl-tied-shirt.png') as ImageSourcePropType,
  'variant-cherry-picnic-daisy-dukes': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-cherry-picnic-daisy-dukes.png') as ImageSourcePropType,
  'variant-cherry-picnic-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-cherry-picnic-mini-dress.png') as ImageSourcePropType,
  'variant-cow-print-boyshort': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-cow-print-boyshort.png') as ImageSourcePropType,
  'variant-cow-print-daisy-dukes': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-cow-print-daisy-dukes.png') as ImageSourcePropType,
  'variant-cow-print-mini-skirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-cow-print-mini-skirt.png') as ImageSourcePropType,
  'variant-cow-print-sport-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-cow-print-sport-bra.png') as ImageSourcePropType,
  'variant-crimson-velvet-jacket': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-crimson-velvet-jacket.png') as ImageSourcePropType,
  'variant-crimson-velvet-string-bottom': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-crimson-velvet-string-bottom.png') as ImageSourcePropType,
  'variant-denim-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-denim-mini-dress.png') as ImageSourcePropType,
  'variant-denim-tied-shirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-denim-tied-shirt.png') as ImageSourcePropType,
  'variant-emerald-satin-jacket': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-emerald-satin-jacket.png') as ImageSourcePropType,
  'variant-emerald-sport-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-emerald-sport-bra.png') as ImageSourcePropType,
  'variant-floral-daisy-dukes': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-floral-daisy-dukes.png') as ImageSourcePropType,
  'variant-floral-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-floral-mini-dress.png') as ImageSourcePropType,
  'variant-floral-tied-shirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-floral-tied-shirt.png') as ImageSourcePropType,
  'variant-leopard-afterparty-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-leopard-afterparty-mini-dress.png') as ImageSourcePropType,
  'variant-leopard-bikini-bottom': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-leopard-bikini-bottom.png') as ImageSourcePropType,
  'variant-leopard-bootcut-jeans': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-leopard-bootcut-jeans.png') as ImageSourcePropType,
  'variant-lilac-lace-balconette': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-lilac-lace-balconette.png') as ImageSourcePropType,
  'variant-lilac-love-letter-tied-shirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-lilac-love-letter-tied-shirt.png') as ImageSourcePropType,
  'variant-mint-clover-mini-skirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-mint-clover-mini-skirt.png') as ImageSourcePropType,
  'variant-pink-satin-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-pink-satin-mini-dress.png') as ImageSourcePropType,
  'variant-pink-satin-mini-skirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-pink-satin-mini-skirt.png') as ImageSourcePropType,
  'variant-pink-sport-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-pink-sport-bra.png') as ImageSourcePropType,
  'variant-plaid-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-plaid-mini-dress.png') as ImageSourcePropType,
  'variant-rhinestone-bootcut-jeans': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-rhinestone-bootcut-jeans.png') as ImageSourcePropType,
  'variant-rhinestone-daisy-dukes': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-rhinestone-daisy-dukes.png') as ImageSourcePropType,
  'variant-rhinestone-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-rhinestone-mini-dress.png') as ImageSourcePropType,
  'variant-rhinestone-sport-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-rhinestone-sport-bra.png') as ImageSourcePropType,
  'variant-rhinestone-string-panty': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-rhinestone-string-panty.png') as ImageSourcePropType,
  'variant-rhinestone-tied-shirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-rhinestone-tied-shirt.png') as ImageSourcePropType,
  'variant-rose-boyshort': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-rose-boyshort.png') as ImageSourcePropType,
  'variant-rose-lace-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-rose-lace-bra.png') as ImageSourcePropType,
  'variant-rose-string-panty': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-rose-string-panty.png') as ImageSourcePropType,
  'variant-silver-mini-dress': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-silver-mini-dress.png') as ImageSourcePropType,
  'variant-white-boyshort': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-white-boyshort.png') as ImageSourcePropType,
  'variant-white-lace-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-white-lace-bra.png') as ImageSourcePropType,
  'variant-white-lace-tied-shirt': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-white-lace-tied-shirt.png') as ImageSourcePropType,
  'variant-white-sport-bra': require('./assets/studio/fitted-layers/body-01/pose-01/regenerated/variant-white-sport-bra.png') as ImageSourcePropType,
};
const USE_REGENERATED_FITTED_LAYERS = false;
function studioRegeneratedFittedLayerSource(id: string) {
  return USE_REGENERATED_FITTED_LAYERS ? STUDIO_REGENERATED_FITTED_LAYER_ART[id] : undefined;
}
const STUDIO_GENERATED_PREVIEW_ART: Record<string, ImageSourcePropType> = {
  'fit-black-felt-cowboy-hat': require('./assets/studio/product-cutouts/generated/fit-black-felt-cowboy-hat.png') as ImageSourcePropType,
  'fit-black-lace-bra': require('./assets/studio/product-cutouts/generated/fit-black-lace-bra.png') as ImageSourcePropType,
  'fit-black-leather-shorts': require('./assets/studio/product-cutouts/generated/fit-black-leather-shorts.png') as ImageSourcePropType,
  'fit-black-moto-vest': require('./assets/studio/product-cutouts/generated/fit-black-moto-vest.png') as ImageSourcePropType,
  'fit-black-satin-tie-top': require('./assets/studio/product-cutouts/generated/fit-black-satin-tie-top.png') as ImageSourcePropType,
  'fit-black-string-panty': require('./assets/studio/product-cutouts/generated/fit-black-string-panty.png') as ImageSourcePropType,
  'fit-black-studded-boots': require('./assets/studio/product-cutouts/generated/fit-black-studded-boots.png') as ImageSourcePropType,
  'fit-black-velvet-mini-dress': require('./assets/studio/product-cutouts/generated/fit-black-velvet-mini-dress.png') as ImageSourcePropType,
  'fit-cow-print-boyshort-panty': require('./assets/studio/product-cutouts/generated/fit-cow-print-boyshort-panty.png') as ImageSourcePropType,
  'fit-cow-print-sport-bra': require('./assets/studio/product-cutouts/generated/fit-cow-print-sport-bra.png') as ImageSourcePropType,
  'fit-cowhide-daisy-dukes': require('./assets/studio/product-cutouts/generated/fit-cowhide-daisy-dukes.png') as ImageSourcePropType,
  'fit-cream-pearl-snap-tie-top': require('./assets/studio/product-cutouts/generated/fit-cream-pearl-snap-tie-top.png') as ImageSourcePropType,
  'fit-dark-denim-daisy-dukes': require('./assets/studio/product-cutouts/generated/fit-dark-denim-daisy-dukes.png') as ImageSourcePropType,
  'fit-indigo-bootcut-pants': require('./assets/studio/product-cutouts/generated/fit-indigo-bootcut-pants.png') as ImageSourcePropType,
  'fit-ivory-lace-mini-dress': require('./assets/studio/product-cutouts/generated/fit-ivory-lace-mini-dress.png') as ImageSourcePropType,
  'fit-light-wash-denim-vest': require('./assets/studio/product-cutouts/generated/fit-light-wash-denim-vest.png') as ImageSourcePropType,
  'fit-midnight-bootcut-pants': require('./assets/studio/product-cutouts/generated/fit-midnight-bootcut-pants.png') as ImageSourcePropType,
  'fit-midnight-rhinestone-mini-dress': require('./assets/studio/product-cutouts/generated/fit-midnight-rhinestone-mini-dress.png') as ImageSourcePropType,
  'fit-pink-cowgirl-boots': require('./assets/studio/product-cutouts/generated/fit-pink-cowgirl-boots.png') as ImageSourcePropType,
  'fit-pink-satin-mini-skirt': require('./assets/studio/product-cutouts/generated/fit-pink-satin-mini-skirt.png') as ImageSourcePropType,
  'fit-red-plaid-mini-skirt': require('./assets/studio/product-cutouts/generated/fit-red-plaid-mini-skirt.png') as ImageSourcePropType,
  'fit-rhinestone-sport-bra': require('./assets/studio/product-cutouts/generated/fit-rhinestone-sport-bra.png') as ImageSourcePropType,
  'fit-rhinestone-string-panty': require('./assets/studio/product-cutouts/generated/fit-rhinestone-string-panty.png') as ImageSourcePropType,
  'fit-rhinestone-white-tie-top': require('./assets/studio/product-cutouts/generated/fit-rhinestone-white-tie-top.png') as ImageSourcePropType,
  'fit-rose-boyshort-panty': require('./assets/studio/product-cutouts/generated/fit-rose-boyshort-panty.png') as ImageSourcePropType,
  'fit-rose-floral-tie-top': require('./assets/studio/product-cutouts/generated/fit-rose-floral-tie-top.png') as ImageSourcePropType,
  'fit-rose-satin-mini-dress': require('./assets/studio/product-cutouts/generated/fit-rose-satin-mini-dress.png') as ImageSourcePropType,
  'fit-rose-sport-bra': require('./assets/studio/product-cutouts/generated/fit-rose-sport-bra.png') as ImageSourcePropType,
  'fit-ruby-plaid-mini-dress': require('./assets/studio/product-cutouts/generated/fit-ruby-plaid-mini-dress.png') as ImageSourcePropType,
  'fit-silver-rhinestone-skirt': require('./assets/studio/product-cutouts/generated/fit-silver-rhinestone-skirt.png') as ImageSourcePropType,
  'fit-silver-stage-mini-dress': require('./assets/studio/product-cutouts/generated/fit-silver-stage-mini-dress.png') as ImageSourcePropType,
  'fit-straw-cowboy-hat': require('./assets/studio/product-cutouts/generated/fit-straw-cowboy-hat.png') as ImageSourcePropType,
  'fit-sunset-denim-mini-dress': require('./assets/studio/product-cutouts/generated/fit-sunset-denim-mini-dress.png') as ImageSourcePropType,
  'fit-tan-fringe-jacket': require('./assets/studio/product-cutouts/generated/fit-tan-fringe-jacket.png') as ImageSourcePropType,
  'fit-turquoise-cowgirl-boots': require('./assets/studio/product-cutouts/generated/fit-turquoise-cowgirl-boots.png') as ImageSourcePropType,
  'fit-turquoise-rodeo-mini-dress': require('./assets/studio/product-cutouts/generated/fit-turquoise-rodeo-mini-dress.png') as ImageSourcePropType,
  'fit-turquoise-tie-top': require('./assets/studio/product-cutouts/generated/fit-turquoise-tie-top.png') as ImageSourcePropType,
  'fit-washed-denim-tie-top': require('./assets/studio/product-cutouts/generated/fit-washed-denim-tie-top.png') as ImageSourcePropType,
  'fit-white-boyshort-panty': require('./assets/studio/product-cutouts/generated/fit-white-boyshort-panty.png') as ImageSourcePropType,
  'fit-white-rhinestone-vest': require('./assets/studio/product-cutouts/generated/fit-white-rhinestone-vest.png') as ImageSourcePropType,
  'fit-white-rodeo-boots': require('./assets/studio/product-cutouts/generated/fit-white-rodeo-boots.png') as ImageSourcePropType,
  'fit-white-rodeo-hat': require('./assets/studio/product-cutouts/generated/fit-white-rodeo-hat.png') as ImageSourcePropType,
  'fit-white-sport-bra': require('./assets/studio/product-cutouts/generated/fit-white-sport-bra.png') as ImageSourcePropType,
};
const STUDIO_PHOTO_TILE_ART: Record<string, ImageSourcePropType> = {
  'fit-black-felt-cowboy-hat': require('./assets/studio/product-cutouts/photo-tiles/fit-black-felt-cowboy-hat.png') as ImageSourcePropType,
  'fit-black-lace-bra': require('./assets/studio/product-cutouts/photo-tiles/fit-black-lace-bra.png') as ImageSourcePropType,
  'fit-black-leather-shorts': require('./assets/studio/product-cutouts/photo-tiles/fit-black-leather-shorts.png') as ImageSourcePropType,
  'fit-black-moto-vest': require('./assets/studio/product-cutouts/photo-tiles/fit-black-moto-vest.png') as ImageSourcePropType,
  'fit-black-satin-tie-top': require('./assets/studio/product-cutouts/photo-tiles/fit-black-satin-tie-top.png') as ImageSourcePropType,
  'fit-black-string-panty': require('./assets/studio/product-cutouts/photo-tiles/fit-black-string-panty.png') as ImageSourcePropType,
  'fit-black-studded-boots': require('./assets/studio/product-cutouts/photo-tiles/fit-black-studded-boots.png') as ImageSourcePropType,
  'fit-black-velvet-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/fit-black-velvet-mini-dress.png') as ImageSourcePropType,
  'fit-cow-print-boyshort-panty': require('./assets/studio/product-cutouts/photo-tiles/fit-cow-print-boyshort-panty.png') as ImageSourcePropType,
  'fit-cow-print-sport-bra': require('./assets/studio/product-cutouts/photo-tiles/fit-cow-print-sport-bra.png') as ImageSourcePropType,
  'fit-cowhide-daisy-dukes': require('./assets/studio/product-cutouts/photo-tiles/fit-cowhide-daisy-dukes.png') as ImageSourcePropType,
  'fit-cream-pearl-snap-tie-top': require('./assets/studio/product-cutouts/photo-tiles/fit-cream-pearl-snap-tie-top.png') as ImageSourcePropType,
  'fit-dark-denim-daisy-dukes': require('./assets/studio/product-cutouts/photo-tiles/fit-dark-denim-daisy-dukes.png') as ImageSourcePropType,
  'fit-indigo-bootcut-pants': require('./assets/studio/product-cutouts/photo-tiles/fit-indigo-bootcut-pants.png') as ImageSourcePropType,
  'fit-ivory-lace-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/fit-ivory-lace-mini-dress.png') as ImageSourcePropType,
  'fit-light-wash-denim-vest': require('./assets/studio/product-cutouts/photo-tiles/fit-light-wash-denim-vest.png') as ImageSourcePropType,
  'fit-midnight-bootcut-pants': require('./assets/studio/product-cutouts/photo-tiles/fit-midnight-bootcut-pants.png') as ImageSourcePropType,
  'fit-midnight-rhinestone-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/fit-midnight-rhinestone-mini-dress.png') as ImageSourcePropType,
  'fit-pink-cowgirl-boots': require('./assets/studio/product-cutouts/photo-tiles/fit-pink-cowgirl-boots.png') as ImageSourcePropType,
  'fit-pink-satin-mini-skirt': require('./assets/studio/product-cutouts/photo-tiles/fit-pink-satin-mini-skirt.png') as ImageSourcePropType,
  'fit-red-plaid-mini-skirt': require('./assets/studio/product-cutouts/photo-tiles/fit-red-plaid-mini-skirt.png') as ImageSourcePropType,
  'fit-rhinestone-sport-bra': require('./assets/studio/product-cutouts/photo-tiles/fit-rhinestone-sport-bra.png') as ImageSourcePropType,
  'fit-rhinestone-string-panty': require('./assets/studio/product-cutouts/photo-tiles/fit-rhinestone-string-panty.png') as ImageSourcePropType,
  'fit-rhinestone-white-tie-top': require('./assets/studio/product-cutouts/photo-tiles/fit-rhinestone-white-tie-top.png') as ImageSourcePropType,
  'fit-rose-boyshort-panty': require('./assets/studio/product-cutouts/photo-tiles/fit-rose-boyshort-panty.png') as ImageSourcePropType,
  'fit-rose-floral-tie-top': require('./assets/studio/product-cutouts/photo-tiles/fit-rose-floral-tie-top.png') as ImageSourcePropType,
  'fit-rose-satin-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/fit-rose-satin-mini-dress.png') as ImageSourcePropType,
  'fit-rose-sport-bra': require('./assets/studio/product-cutouts/photo-tiles/fit-rose-sport-bra.png') as ImageSourcePropType,
  'fit-ruby-plaid-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/fit-ruby-plaid-mini-dress.png') as ImageSourcePropType,
  'fit-silver-rhinestone-skirt': require('./assets/studio/product-cutouts/photo-tiles/fit-silver-rhinestone-skirt.png') as ImageSourcePropType,
  'fit-silver-stage-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/fit-silver-stage-mini-dress.png') as ImageSourcePropType,
  'fit-straw-cowboy-hat': require('./assets/studio/product-cutouts/photo-tiles/fit-straw-cowboy-hat.png') as ImageSourcePropType,
  'fit-sunset-denim-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/fit-sunset-denim-mini-dress.png') as ImageSourcePropType,
  'fit-tan-fringe-jacket': require('./assets/studio/product-cutouts/photo-tiles/fit-tan-fringe-jacket.png') as ImageSourcePropType,
  'fit-turquoise-cowgirl-boots': require('./assets/studio/product-cutouts/photo-tiles/fit-turquoise-cowgirl-boots.png') as ImageSourcePropType,
  'fit-turquoise-rodeo-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/fit-turquoise-rodeo-mini-dress.png') as ImageSourcePropType,
  'fit-turquoise-tie-top': require('./assets/studio/product-cutouts/photo-tiles/fit-turquoise-tie-top.png') as ImageSourcePropType,
  'fit-washed-denim-tie-top': require('./assets/studio/product-cutouts/photo-tiles/fit-washed-denim-tie-top.png') as ImageSourcePropType,
  'fit-white-boyshort-panty': require('./assets/studio/product-cutouts/photo-tiles/fit-white-boyshort-panty.png') as ImageSourcePropType,
  'fit-white-rhinestone-vest': require('./assets/studio/product-cutouts/photo-tiles/fit-white-rhinestone-vest.png') as ImageSourcePropType,
  'fit-white-rodeo-boots': require('./assets/studio/product-cutouts/photo-tiles/fit-white-rodeo-boots.png') as ImageSourcePropType,
  'fit-white-rodeo-hat': require('./assets/studio/product-cutouts/photo-tiles/fit-white-rodeo-hat.png') as ImageSourcePropType,
  'fit-white-sport-bra': require('./assets/studio/product-cutouts/photo-tiles/fit-white-sport-bra.png') as ImageSourcePropType,
  'layer-black-boyshort-panty': require('./assets/studio/product-cutouts/photo-tiles/layer-black-boyshort-panty.png') as ImageSourcePropType,
  'layer-black-sport-bra': require('./assets/studio/product-cutouts/photo-tiles/layer-black-sport-bra.png') as ImageSourcePropType,
  'layer-black-sport-set': require('./assets/studio/product-cutouts/photo-tiles/layer-black-sport-set.png') as ImageSourcePropType,
  'layer-blue-lace-cami': require('./assets/studio/product-cutouts/photo-tiles/layer-blue-lace-cami.png') as ImageSourcePropType,
  'layer-cow-print-dress': require('./assets/studio/product-cutouts/photo-tiles/layer-cow-print-dress.png') as ImageSourcePropType,
  'layer-cow-print-set': require('./assets/studio/product-cutouts/photo-tiles/layer-cow-print-set.png') as ImageSourcePropType,
  'layer-cowboy-boots': require('./assets/studio/product-cutouts/photo-tiles/layer-cowboy-boots.png') as ImageSourcePropType,
  'layer-cowboy-hat': require('./assets/studio/product-cutouts/photo-tiles/layer-cowboy-hat.png') as ImageSourcePropType,
  'layer-cream-lace-bra': require('./assets/studio/product-cutouts/photo-tiles/layer-cream-lace-bra.png') as ImageSourcePropType,
  'layer-cream-lace-panty': require('./assets/studio/product-cutouts/photo-tiles/layer-cream-lace-panty.png') as ImageSourcePropType,
  'layer-cream-lace-set': require('./assets/studio/product-cutouts/photo-tiles/layer-cream-lace-set.png') as ImageSourcePropType,
  'layer-daisy-dukes': require('./assets/studio/product-cutouts/photo-tiles/layer-daisy-dukes.png') as ImageSourcePropType,
  'layer-denim-mini-skirt': require('./assets/studio/product-cutouts/photo-tiles/layer-denim-mini-skirt.png') as ImageSourcePropType,
  'layer-denim-sleep-set': require('./assets/studio/product-cutouts/photo-tiles/layer-denim-sleep-set.png') as ImageSourcePropType,
  'layer-denim-vest': require('./assets/studio/product-cutouts/photo-tiles/layer-denim-vest.png') as ImageSourcePropType,
  'layer-fringe-suede-jacket': require('./assets/studio/product-cutouts/photo-tiles/layer-fringe-suede-jacket.png') as ImageSourcePropType,
  'layer-pearl-snap-shirt': require('./assets/studio/product-cutouts/photo-tiles/layer-pearl-snap-shirt.png') as ImageSourcePropType,
  'layer-red-flannel-shirt': require('./assets/studio/product-cutouts/photo-tiles/layer-red-flannel-shirt.png') as ImageSourcePropType,
  'layer-red-rodeo-set': require('./assets/studio/product-cutouts/photo-tiles/layer-red-rodeo-set.png') as ImageSourcePropType,
  'layer-rhinestone-slip-dress': require('./assets/studio/product-cutouts/photo-tiles/layer-rhinestone-slip-dress.png') as ImageSourcePropType,
  'layer-rose-lace-bra': require('./assets/studio/product-cutouts/photo-tiles/layer-rose-lace-bra.png') as ImageSourcePropType,
  'layer-rose-lace-panty': require('./assets/studio/product-cutouts/photo-tiles/layer-rose-lace-panty.png') as ImageSourcePropType,
  'layer-rose-lace-set': require('./assets/studio/product-cutouts/photo-tiles/layer-rose-lace-set.png') as ImageSourcePropType,
  'layer-studded-ankle-boots': require('./assets/studio/product-cutouts/photo-tiles/layer-studded-ankle-boots.png') as ImageSourcePropType,
  'template-accessory-aviators': require('./assets/studio/product-cutouts/photo-tiles/template-accessory-aviators.png') as ImageSourcePropType,
  'template-accessory-bolo': require('./assets/studio/product-cutouts/photo-tiles/template-accessory-bolo.png') as ImageSourcePropType,
  'template-accessory-bow': require('./assets/studio/product-cutouts/photo-tiles/template-accessory-bow.png') as ImageSourcePropType,
  'variant-black-bootcut-jeans': require('./assets/studio/product-cutouts/photo-tiles/variant-black-bootcut-jeans.png') as ImageSourcePropType,
  'variant-black-lace-bra': require('./assets/studio/product-cutouts/photo-tiles/variant-black-lace-bra.png') as ImageSourcePropType,
  'variant-black-leather-daisy-dukes': require('./assets/studio/product-cutouts/photo-tiles/variant-black-leather-daisy-dukes.png') as ImageSourcePropType,
  'variant-black-leather-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/variant-black-leather-mini-dress.png') as ImageSourcePropType,
  'variant-black-leather-mini-skirt': require('./assets/studio/product-cutouts/photo-tiles/variant-black-leather-mini-skirt.png') as ImageSourcePropType,
  'variant-black-satin-tied-shirt': require('./assets/studio/product-cutouts/photo-tiles/variant-black-satin-tied-shirt.png') as ImageSourcePropType,
  'variant-black-string-panty': require('./assets/studio/product-cutouts/photo-tiles/variant-black-string-panty.png') as ImageSourcePropType,
  'variant-cow-print-boyshort': require('./assets/studio/product-cutouts/photo-tiles/variant-cow-print-boyshort.png') as ImageSourcePropType,
  'variant-cow-print-daisy-dukes': require('./assets/studio/product-cutouts/photo-tiles/variant-cow-print-daisy-dukes.png') as ImageSourcePropType,
  'variant-cow-print-mini-skirt': require('./assets/studio/product-cutouts/photo-tiles/variant-cow-print-mini-skirt.png') as ImageSourcePropType,
  'variant-cow-print-sport-bra': require('./assets/studio/product-cutouts/photo-tiles/variant-cow-print-sport-bra.png') as ImageSourcePropType,
  'variant-denim-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/variant-denim-mini-dress.png') as ImageSourcePropType,
  'variant-denim-tied-shirt': require('./assets/studio/product-cutouts/photo-tiles/variant-denim-tied-shirt.png') as ImageSourcePropType,
  'variant-champagne-pearl-balconette': require('./assets/studio/product-cutouts/photo-tiles/variant-champagne-pearl-balconette.png') as ImageSourcePropType,
  'variant-champagne-pearl-tied-shirt': require('./assets/studio/product-cutouts/photo-tiles/variant-champagne-pearl-tied-shirt.png') as ImageSourcePropType,
  'variant-cherry-picnic-daisy-dukes': require('./assets/studio/product-cutouts/photo-tiles/variant-cherry-picnic-daisy-dukes.png') as ImageSourcePropType,
  'variant-cherry-picnic-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/variant-cherry-picnic-mini-dress.png') as ImageSourcePropType,
  'variant-crimson-velvet-jacket': require('./assets/studio/product-cutouts/photo-tiles/variant-crimson-velvet-jacket.png') as ImageSourcePropType,
  'variant-crimson-velvet-string-bottom': require('./assets/studio/product-cutouts/photo-tiles/variant-crimson-velvet-string-bottom.png') as ImageSourcePropType,
  'variant-emerald-satin-jacket': require('./assets/studio/product-cutouts/photo-tiles/variant-emerald-satin-jacket.png') as ImageSourcePropType,
  'variant-emerald-sport-bra': require('./assets/studio/product-cutouts/photo-tiles/variant-emerald-sport-bra.png') as ImageSourcePropType,
  'variant-floral-daisy-dukes': require('./assets/studio/product-cutouts/photo-tiles/variant-floral-daisy-dukes.png') as ImageSourcePropType,
  'variant-floral-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/variant-floral-mini-dress.png') as ImageSourcePropType,
  'variant-floral-tied-shirt': require('./assets/studio/product-cutouts/photo-tiles/variant-floral-tied-shirt.png') as ImageSourcePropType,
  'variant-leopard-afterparty-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/variant-leopard-afterparty-mini-dress.png') as ImageSourcePropType,
  'variant-leopard-bikini-bottom': require('./assets/studio/product-cutouts/photo-tiles/variant-leopard-bikini-bottom.png') as ImageSourcePropType,
  'variant-leopard-bootcut-jeans': require('./assets/studio/product-cutouts/photo-tiles/variant-leopard-bootcut-jeans.png') as ImageSourcePropType,
  'variant-lilac-lace-balconette': require('./assets/studio/product-cutouts/photo-tiles/variant-lilac-lace-balconette.png') as ImageSourcePropType,
  'variant-lilac-love-letter-tied-shirt': require('./assets/studio/product-cutouts/photo-tiles/variant-lilac-love-letter-tied-shirt.png') as ImageSourcePropType,
  'variant-mint-clover-mini-skirt': require('./assets/studio/product-cutouts/photo-tiles/variant-mint-clover-mini-skirt.png') as ImageSourcePropType,
  'variant-pink-satin-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/variant-pink-satin-mini-dress.png') as ImageSourcePropType,
  'variant-pink-satin-mini-skirt': require('./assets/studio/product-cutouts/photo-tiles/variant-pink-satin-mini-skirt.png') as ImageSourcePropType,
  'variant-pink-sport-bra': require('./assets/studio/product-cutouts/photo-tiles/variant-pink-sport-bra.png') as ImageSourcePropType,
  'variant-plaid-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/variant-plaid-mini-dress.png') as ImageSourcePropType,
  'variant-rhinestone-bootcut-jeans': require('./assets/studio/product-cutouts/photo-tiles/variant-rhinestone-bootcut-jeans.png') as ImageSourcePropType,
  'variant-rhinestone-daisy-dukes': require('./assets/studio/product-cutouts/photo-tiles/variant-rhinestone-daisy-dukes.png') as ImageSourcePropType,
  'variant-rhinestone-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/variant-rhinestone-mini-dress.png') as ImageSourcePropType,
  'variant-rhinestone-sport-bra': require('./assets/studio/product-cutouts/photo-tiles/variant-rhinestone-sport-bra.png') as ImageSourcePropType,
  'variant-rhinestone-string-panty': require('./assets/studio/product-cutouts/photo-tiles/variant-rhinestone-string-panty.png') as ImageSourcePropType,
  'variant-rhinestone-tied-shirt': require('./assets/studio/product-cutouts/photo-tiles/variant-rhinestone-tied-shirt.png') as ImageSourcePropType,
  'variant-rose-boyshort': require('./assets/studio/product-cutouts/photo-tiles/variant-rose-boyshort.png') as ImageSourcePropType,
  'variant-rose-lace-bra': require('./assets/studio/product-cutouts/photo-tiles/variant-rose-lace-bra.png') as ImageSourcePropType,
  'variant-rose-string-panty': require('./assets/studio/product-cutouts/photo-tiles/variant-rose-string-panty.png') as ImageSourcePropType,
  'variant-silver-mini-dress': require('./assets/studio/product-cutouts/photo-tiles/variant-silver-mini-dress.png') as ImageSourcePropType,
  'variant-white-boyshort': require('./assets/studio/product-cutouts/photo-tiles/variant-white-boyshort.png') as ImageSourcePropType,
  'variant-white-lace-bra': require('./assets/studio/product-cutouts/photo-tiles/variant-white-lace-bra.png') as ImageSourcePropType,
  'variant-white-lace-tied-shirt': require('./assets/studio/product-cutouts/photo-tiles/variant-white-lace-tied-shirt.png') as ImageSourcePropType,
  'variant-white-sport-bra': require('./assets/studio/product-cutouts/photo-tiles/variant-white-sport-bra.png') as ImageSourcePropType,
};
const STUDIO_REBUILT_PREVIEW_ART: Record<string, ImageSourcePropType> = {
  'fit-black-felt-cowboy-hat': require('./assets/studio/product-cutouts/rebuilt/fit-black-felt-cowboy-hat.png') as ImageSourcePropType,
  'fit-black-lace-bra': require('./assets/studio/product-cutouts/rebuilt/fit-black-lace-bra.png') as ImageSourcePropType,
  'fit-black-leather-shorts': require('./assets/studio/product-cutouts/rebuilt/fit-black-leather-shorts.png') as ImageSourcePropType,
  'fit-black-moto-vest': require('./assets/studio/product-cutouts/rebuilt/fit-black-moto-vest.png') as ImageSourcePropType,
  'fit-black-satin-tie-top': require('./assets/studio/product-cutouts/rebuilt/fit-black-satin-tie-top.png') as ImageSourcePropType,
  'fit-black-string-panty': require('./assets/studio/product-cutouts/rebuilt/fit-black-string-panty.png') as ImageSourcePropType,
  'fit-black-studded-boots': require('./assets/studio/product-cutouts/rebuilt/fit-black-studded-boots.png') as ImageSourcePropType,
  'fit-black-velvet-mini-dress': require('./assets/studio/product-cutouts/rebuilt/fit-black-velvet-mini-dress.png') as ImageSourcePropType,
  'fit-cow-print-boyshort-panty': require('./assets/studio/product-cutouts/rebuilt/fit-cow-print-boyshort-panty.png') as ImageSourcePropType,
  'fit-cow-print-sport-bra': require('./assets/studio/product-cutouts/rebuilt/fit-cow-print-sport-bra.png') as ImageSourcePropType,
  'fit-cowhide-daisy-dukes': require('./assets/studio/product-cutouts/rebuilt/fit-cowhide-daisy-dukes.png') as ImageSourcePropType,
  'fit-cream-pearl-snap-tie-top': require('./assets/studio/product-cutouts/rebuilt/fit-cream-pearl-snap-tie-top.png') as ImageSourcePropType,
  'fit-dark-denim-daisy-dukes': require('./assets/studio/product-cutouts/rebuilt/fit-dark-denim-daisy-dukes.png') as ImageSourcePropType,
  'fit-indigo-bootcut-pants': require('./assets/studio/product-cutouts/rebuilt/fit-indigo-bootcut-pants.png') as ImageSourcePropType,
  'fit-ivory-lace-mini-dress': require('./assets/studio/product-cutouts/rebuilt/fit-ivory-lace-mini-dress.png') as ImageSourcePropType,
  'fit-light-wash-denim-vest': require('./assets/studio/product-cutouts/rebuilt/fit-light-wash-denim-vest.png') as ImageSourcePropType,
  'fit-midnight-bootcut-pants': require('./assets/studio/product-cutouts/rebuilt/fit-midnight-bootcut-pants.png') as ImageSourcePropType,
  'fit-midnight-rhinestone-mini-dress': require('./assets/studio/product-cutouts/rebuilt/fit-midnight-rhinestone-mini-dress.png') as ImageSourcePropType,
  'fit-pink-cowgirl-boots': require('./assets/studio/product-cutouts/rebuilt/fit-pink-cowgirl-boots.png') as ImageSourcePropType,
  'fit-pink-satin-mini-skirt': require('./assets/studio/product-cutouts/rebuilt/fit-pink-satin-mini-skirt.png') as ImageSourcePropType,
  'fit-red-plaid-mini-skirt': require('./assets/studio/product-cutouts/rebuilt/fit-red-plaid-mini-skirt.png') as ImageSourcePropType,
  'fit-rhinestone-sport-bra': require('./assets/studio/product-cutouts/rebuilt/fit-rhinestone-sport-bra.png') as ImageSourcePropType,
  'fit-rhinestone-string-panty': require('./assets/studio/product-cutouts/rebuilt/fit-rhinestone-string-panty.png') as ImageSourcePropType,
  'fit-rhinestone-white-tie-top': require('./assets/studio/product-cutouts/rebuilt/fit-rhinestone-white-tie-top.png') as ImageSourcePropType,
  'fit-rose-boyshort-panty': require('./assets/studio/product-cutouts/rebuilt/fit-rose-boyshort-panty.png') as ImageSourcePropType,
  'fit-rose-floral-tie-top': require('./assets/studio/product-cutouts/rebuilt/fit-rose-floral-tie-top.png') as ImageSourcePropType,
  'fit-rose-satin-mini-dress': require('./assets/studio/product-cutouts/rebuilt/fit-rose-satin-mini-dress.png') as ImageSourcePropType,
  'fit-rose-sport-bra': require('./assets/studio/product-cutouts/rebuilt/fit-rose-sport-bra.png') as ImageSourcePropType,
  'fit-ruby-plaid-mini-dress': require('./assets/studio/product-cutouts/rebuilt/fit-ruby-plaid-mini-dress.png') as ImageSourcePropType,
  'fit-silver-rhinestone-skirt': require('./assets/studio/product-cutouts/rebuilt/fit-silver-rhinestone-skirt.png') as ImageSourcePropType,
  'fit-silver-stage-mini-dress': require('./assets/studio/product-cutouts/rebuilt/fit-silver-stage-mini-dress.png') as ImageSourcePropType,
  'fit-straw-cowboy-hat': require('./assets/studio/product-cutouts/rebuilt/fit-straw-cowboy-hat.png') as ImageSourcePropType,
  'fit-sunset-denim-mini-dress': require('./assets/studio/product-cutouts/rebuilt/fit-sunset-denim-mini-dress.png') as ImageSourcePropType,
  'fit-tan-fringe-jacket': require('./assets/studio/product-cutouts/rebuilt/fit-tan-fringe-jacket.png') as ImageSourcePropType,
  'fit-turquoise-cowgirl-boots': require('./assets/studio/product-cutouts/rebuilt/fit-turquoise-cowgirl-boots.png') as ImageSourcePropType,
  'fit-turquoise-rodeo-mini-dress': require('./assets/studio/product-cutouts/rebuilt/fit-turquoise-rodeo-mini-dress.png') as ImageSourcePropType,
  'fit-turquoise-tie-top': require('./assets/studio/product-cutouts/rebuilt/fit-turquoise-tie-top.png') as ImageSourcePropType,
  'fit-washed-denim-tie-top': require('./assets/studio/product-cutouts/rebuilt/fit-washed-denim-tie-top.png') as ImageSourcePropType,
  'fit-white-boyshort-panty': require('./assets/studio/product-cutouts/rebuilt/fit-white-boyshort-panty.png') as ImageSourcePropType,
  'fit-white-rhinestone-vest': require('./assets/studio/product-cutouts/rebuilt/fit-white-rhinestone-vest.png') as ImageSourcePropType,
  'fit-white-rodeo-boots': require('./assets/studio/product-cutouts/rebuilt/fit-white-rodeo-boots.png') as ImageSourcePropType,
  'fit-white-rodeo-hat': require('./assets/studio/product-cutouts/rebuilt/fit-white-rodeo-hat.png') as ImageSourcePropType,
  'fit-white-sport-bra': require('./assets/studio/product-cutouts/rebuilt/fit-white-sport-bra.png') as ImageSourcePropType,
  'layer-black-boyshort-panty': require('./assets/studio/product-cutouts/rebuilt/layer-black-boyshort-panty.png') as ImageSourcePropType,
  'layer-black-sport-bra': require('./assets/studio/product-cutouts/rebuilt/layer-black-sport-bra.png') as ImageSourcePropType,
  'layer-black-sport-set': require('./assets/studio/product-cutouts/rebuilt/layer-black-sport-set.png') as ImageSourcePropType,
  'layer-blue-lace-cami': require('./assets/studio/product-cutouts/rebuilt/layer-blue-lace-cami.png') as ImageSourcePropType,
  'layer-cow-print-dress': require('./assets/studio/product-cutouts/rebuilt/layer-cow-print-dress.png') as ImageSourcePropType,
  'layer-cow-print-set': require('./assets/studio/product-cutouts/rebuilt/layer-cow-print-set.png') as ImageSourcePropType,
  'layer-cowboy-boots': require('./assets/studio/product-cutouts/rebuilt/layer-cowboy-boots.png') as ImageSourcePropType,
  'layer-cowboy-hat': require('./assets/studio/product-cutouts/rebuilt/layer-cowboy-hat.png') as ImageSourcePropType,
  'layer-cream-lace-bra': require('./assets/studio/product-cutouts/rebuilt/layer-cream-lace-bra.png') as ImageSourcePropType,
  'layer-cream-lace-panty': require('./assets/studio/product-cutouts/rebuilt/layer-cream-lace-panty.png') as ImageSourcePropType,
  'layer-cream-lace-set': require('./assets/studio/product-cutouts/rebuilt/layer-cream-lace-set.png') as ImageSourcePropType,
  'layer-daisy-dukes': require('./assets/studio/product-cutouts/rebuilt/layer-daisy-dukes.png') as ImageSourcePropType,
  'layer-denim-mini-skirt': require('./assets/studio/product-cutouts/rebuilt/layer-denim-mini-skirt.png') as ImageSourcePropType,
  'layer-denim-sleep-set': require('./assets/studio/product-cutouts/rebuilt/layer-denim-sleep-set.png') as ImageSourcePropType,
  'layer-denim-vest': require('./assets/studio/product-cutouts/rebuilt/layer-denim-vest.png') as ImageSourcePropType,
  'layer-fringe-suede-jacket': require('./assets/studio/product-cutouts/rebuilt/layer-fringe-suede-jacket.png') as ImageSourcePropType,
  'layer-pearl-snap-shirt': require('./assets/studio/product-cutouts/rebuilt/layer-pearl-snap-shirt.png') as ImageSourcePropType,
  'layer-red-flannel-shirt': require('./assets/studio/product-cutouts/rebuilt/layer-red-flannel-shirt.png') as ImageSourcePropType,
  'layer-red-rodeo-set': require('./assets/studio/product-cutouts/rebuilt/layer-red-rodeo-set.png') as ImageSourcePropType,
  'layer-rhinestone-slip-dress': require('./assets/studio/product-cutouts/rebuilt/layer-rhinestone-slip-dress.png') as ImageSourcePropType,
  'layer-rose-lace-bra': require('./assets/studio/product-cutouts/rebuilt/layer-rose-lace-bra.png') as ImageSourcePropType,
  'layer-rose-lace-panty': require('./assets/studio/product-cutouts/rebuilt/layer-rose-lace-panty.png') as ImageSourcePropType,
  'layer-rose-lace-set': require('./assets/studio/product-cutouts/rebuilt/layer-rose-lace-set.png') as ImageSourcePropType,
  'layer-studded-ankle-boots': require('./assets/studio/product-cutouts/rebuilt/layer-studded-ankle-boots.png') as ImageSourcePropType,
  'template-accessory-aviators': require('./assets/studio/product-cutouts/rebuilt/template-accessory-aviators.png') as ImageSourcePropType,
  'template-accessory-bolo': require('./assets/studio/product-cutouts/rebuilt/template-accessory-bolo.png') as ImageSourcePropType,
  'template-accessory-bow': require('./assets/studio/product-cutouts/rebuilt/template-accessory-bow.png') as ImageSourcePropType,
  'template-color-bronde': require('./assets/studio/product-cutouts/rebuilt/template-color-bronde.png') as ImageSourcePropType,
  'template-color-copper': require('./assets/studio/product-cutouts/rebuilt/template-color-copper.png') as ImageSourcePropType,
  'template-color-ice-blonde': require('./assets/studio/product-cutouts/rebuilt/template-color-ice-blonde.png') as ImageSourcePropType,
  'template-color-raven': require('./assets/studio/product-cutouts/rebuilt/template-color-raven.png') as ImageSourcePropType,
  'template-hair-bob': require('./assets/studio/product-cutouts/rebuilt/template-hair-bob.png') as ImageSourcePropType,
  'template-hair-high-pony': require('./assets/studio/product-cutouts/rebuilt/template-hair-high-pony.png') as ImageSourcePropType,
  'template-hair-long-waves': require('./assets/studio/product-cutouts/rebuilt/template-hair-long-waves.png') as ImageSourcePropType,
  'template-hair-pixie': require('./assets/studio/product-cutouts/rebuilt/template-hair-pixie.png') as ImageSourcePropType,
  'template-makeup-bronze-glow': require('./assets/studio/product-cutouts/rebuilt/template-makeup-bronze-glow.png') as ImageSourcePropType,
  'template-makeup-heavy-music': require('./assets/studio/product-cutouts/rebuilt/template-makeup-heavy-music.png') as ImageSourcePropType,
  'template-makeup-soft-glam': require('./assets/studio/product-cutouts/rebuilt/template-makeup-soft-glam.png') as ImageSourcePropType,
  'template-pose-front': require('./assets/studio/product-cutouts/rebuilt/template-pose-front.png') as ImageSourcePropType,
  'template-pose-shoulder': require('./assets/studio/product-cutouts/rebuilt/template-pose-shoulder.png') as ImageSourcePropType,
  'variant-black-bootcut-jeans': require('./assets/studio/product-cutouts/rebuilt/variant-black-bootcut-jeans.png') as ImageSourcePropType,
  'variant-black-lace-bra': require('./assets/studio/product-cutouts/rebuilt/variant-black-lace-bra.png') as ImageSourcePropType,
  'variant-black-leather-daisy-dukes': require('./assets/studio/product-cutouts/rebuilt/variant-black-leather-daisy-dukes.png') as ImageSourcePropType,
  'variant-black-leather-mini-dress': require('./assets/studio/product-cutouts/rebuilt/variant-black-leather-mini-dress.png') as ImageSourcePropType,
  'variant-black-leather-mini-skirt': require('./assets/studio/product-cutouts/rebuilt/variant-black-leather-mini-skirt.png') as ImageSourcePropType,
  'variant-black-satin-tied-shirt': require('./assets/studio/product-cutouts/rebuilt/variant-black-satin-tied-shirt.png') as ImageSourcePropType,
  'variant-black-string-panty': require('./assets/studio/product-cutouts/rebuilt/variant-black-string-panty.png') as ImageSourcePropType,
  'variant-cow-print-boyshort': require('./assets/studio/product-cutouts/rebuilt/variant-cow-print-boyshort.png') as ImageSourcePropType,
  'variant-cow-print-daisy-dukes': require('./assets/studio/product-cutouts/rebuilt/variant-cow-print-daisy-dukes.png') as ImageSourcePropType,
  'variant-cow-print-mini-skirt': require('./assets/studio/product-cutouts/rebuilt/variant-cow-print-mini-skirt.png') as ImageSourcePropType,
  'variant-cow-print-sport-bra': require('./assets/studio/product-cutouts/rebuilt/variant-cow-print-sport-bra.png') as ImageSourcePropType,
  'variant-denim-mini-dress': require('./assets/studio/product-cutouts/rebuilt/variant-denim-mini-dress.png') as ImageSourcePropType,
  'variant-denim-tied-shirt': require('./assets/studio/product-cutouts/rebuilt/variant-denim-tied-shirt.png') as ImageSourcePropType,
  'variant-floral-daisy-dukes': require('./assets/studio/product-cutouts/rebuilt/variant-floral-daisy-dukes.png') as ImageSourcePropType,
  'variant-floral-mini-dress': require('./assets/studio/product-cutouts/rebuilt/variant-floral-mini-dress.png') as ImageSourcePropType,
  'variant-floral-tied-shirt': require('./assets/studio/product-cutouts/rebuilt/variant-floral-tied-shirt.png') as ImageSourcePropType,
  'variant-pink-satin-mini-dress': require('./assets/studio/product-cutouts/rebuilt/variant-pink-satin-mini-dress.png') as ImageSourcePropType,
  'variant-pink-satin-mini-skirt': require('./assets/studio/product-cutouts/rebuilt/variant-pink-satin-mini-skirt.png') as ImageSourcePropType,
  'variant-pink-sport-bra': require('./assets/studio/product-cutouts/rebuilt/variant-pink-sport-bra.png') as ImageSourcePropType,
  'variant-plaid-mini-dress': require('./assets/studio/product-cutouts/rebuilt/variant-plaid-mini-dress.png') as ImageSourcePropType,
  'variant-rhinestone-bootcut-jeans': require('./assets/studio/product-cutouts/rebuilt/variant-rhinestone-bootcut-jeans.png') as ImageSourcePropType,
  'variant-rhinestone-daisy-dukes': require('./assets/studio/product-cutouts/rebuilt/variant-rhinestone-daisy-dukes.png') as ImageSourcePropType,
  'variant-rhinestone-mini-dress': require('./assets/studio/product-cutouts/rebuilt/variant-rhinestone-mini-dress.png') as ImageSourcePropType,
  'variant-rhinestone-sport-bra': require('./assets/studio/product-cutouts/rebuilt/variant-rhinestone-sport-bra.png') as ImageSourcePropType,
  'variant-rhinestone-string-panty': require('./assets/studio/product-cutouts/rebuilt/variant-rhinestone-string-panty.png') as ImageSourcePropType,
  'variant-rhinestone-tied-shirt': require('./assets/studio/product-cutouts/rebuilt/variant-rhinestone-tied-shirt.png') as ImageSourcePropType,
  'variant-rose-boyshort': require('./assets/studio/product-cutouts/rebuilt/variant-rose-boyshort.png') as ImageSourcePropType,
  'variant-rose-lace-bra': require('./assets/studio/product-cutouts/rebuilt/variant-rose-lace-bra.png') as ImageSourcePropType,
  'variant-rose-string-panty': require('./assets/studio/product-cutouts/rebuilt/variant-rose-string-panty.png') as ImageSourcePropType,
  'variant-silver-mini-dress': require('./assets/studio/product-cutouts/rebuilt/variant-silver-mini-dress.png') as ImageSourcePropType,
  'variant-white-boyshort': require('./assets/studio/product-cutouts/rebuilt/variant-white-boyshort.png') as ImageSourcePropType,
  'variant-white-lace-bra': require('./assets/studio/product-cutouts/rebuilt/variant-white-lace-bra.png') as ImageSourcePropType,
  'variant-white-lace-tied-shirt': require('./assets/studio/product-cutouts/rebuilt/variant-white-lace-tied-shirt.png') as ImageSourcePropType,
  'variant-white-sport-bra': require('./assets/studio/product-cutouts/rebuilt/variant-white-sport-bra.png') as ImageSourcePropType,
};
const CONTRACT_BACKGROUND_IMAGES = {
  jungle: require('./assets/contracts/backgrounds/jungle-atelier.png') as ImageSourcePropType,
  space: require('./assets/contracts/backgrounds/space-wardrobe.png') as ImageSourcePropType,
  winter: require('./assets/contracts/backgrounds/winter-lodge.png') as ImageSourcePropType,
  neon: require('./assets/contracts/backgrounds/neon-rooftop.png') as ImageSourcePropType,
};
const COUNTRY_LEVEL_SONG = require('./assets/audio/boots-and-diamonds.mp3');
const ITEM_ART: Record<string, ImageSourcePropType> = {
  'smile-sweater':         require('./assets/items/smile-sweater.png'),
  'bad-fit-whites':        require('./assets/items/bad-fit-whites.png'),
  'white-starter-sneakers':require('./assets/items/white-sneakers.png'),
  'basic-sports-bra':      require('./assets/items/black-sports-bra.png'),
  'frizz-serum':           require('./assets/items/frizz-serum.png'),
  'light-pink-makeup':     require('./assets/items/light-pink-makeup.png'),
  'light-red-lip':         require('./assets/items/light-pink-makeup.png'),
  'leopard-thong':         require('./assets/items/leopard-thong.png'),
  'gold-body-chain':       require('./assets/items/gold-body-chain.png'),
  'pink-heart-bra':        require('./assets/items/pink-heart-set.png'),
  'pink-heart-panty':      require('./assets/items/pink-heart-set.png'),
  'red-bottom-heels':      require('./assets/items/red-bottom-heels.png'),
  'swim-black-one-piece': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-black-one-piece.png') as ImageSourcePropType,
  'swim-white-triangle-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-white-triangle-bikini.png') as ImageSourcePropType,
  'swim-pink-sarong-set': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-pink-sarong-set.png') as ImageSourcePropType,
  'swim-red-high-cut': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-red-high-cut.png') as ImageSourcePropType,
  'swim-blue-string-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-blue-string-bikini.png') as ImageSourcePropType,
  'swim-crochet-coverup': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-crochet-coverup.png') as ImageSourcePropType,
  'swim-yacht-gold-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-yacht-gold-bikini.png') as ImageSourcePropType,
  'swim-floral-ruffle-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-floral-ruffle-bikini.png') as ImageSourcePropType,
  'swim-black-bandeau-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-black-bandeau-bikini.png') as ImageSourcePropType,
  'swim-white-ruched-one-piece': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-white-ruched-one-piece.png') as ImageSourcePropType,
  'swim-red-string-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-red-string-bikini.png') as ImageSourcePropType,
  'swim-navy-sport-one-piece': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-navy-sport-one-piece.png') as ImageSourcePropType,
  'swim-pastel-lilac-triangle': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-pastel-lilac-triangle.png') as ImageSourcePropType,
  'swim-mint-high-waist-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-mint-high-waist-bikini.png') as ImageSourcePropType,
  'swim-yellow-retro-halter': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-yellow-retro-halter.png') as ImageSourcePropType,
  'swim-black-cutout-one-piece': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-black-cutout-one-piece.png') as ImageSourcePropType,
  'swim-blue-surf-rashguard-set': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-blue-surf-rashguard-set.png') as ImageSourcePropType,
  'swim-pink-metallic-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-pink-metallic-bikini.png') as ImageSourcePropType,
  'swim-green-tropical-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-green-tropical-bikini.png') as ImageSourcePropType,
  'swim-orange-strapless-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-orange-strapless-bikini.png') as ImageSourcePropType,
  'swim-purple-pinstripe-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-purple-pinstripe-bikini.png') as ImageSourcePropType,
  'swim-gray-ribbed-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-gray-ribbed-bikini.png') as ImageSourcePropType,
  'swim-white-crochet-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-white-crochet-bikini.png') as ImageSourcePropType,
  'swim-black-mesh-coverup-set': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-black-mesh-coverup-set.png') as ImageSourcePropType,
  'swim-coral-sarong-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-coral-sarong-bikini.png') as ImageSourcePropType,
  'swim-teal-one-shoulder-one-piece': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-teal-one-shoulder-one-piece.png') as ImageSourcePropType,
  'swim-cream-linen-coverup-set': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-cream-linen-coverup-set.png') as ImageSourcePropType,
  'swim-zebra-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-zebra-bikini.png') as ImageSourcePropType,
  'swim-leopard-one-piece': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-leopard-one-piece.png') as ImageSourcePropType,
  'swim-silver-chain-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-silver-chain-bikini.png') as ImageSourcePropType,
  'swim-brown-ribbed-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-brown-ribbed-bikini.png') as ImageSourcePropType,
  'swim-ice-blue-high-cut': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-ice-blue-high-cut.png') as ImageSourcePropType,
  'swim-pink-gingham-bikini': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-pink-gingham-bikini.png') as ImageSourcePropType,
  'swim-black-minimal-triangle': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-black-minimal-triangle.png') as ImageSourcePropType,
  'swim-white-athletic-two-piece': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-white-athletic-two-piece.png') as ImageSourcePropType,
  'swim-blue-floral-one-piece': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-blue-floral-one-piece.png') as ImageSourcePropType,
  'swim-red-lifeguard-one-piece': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-red-lifeguard-one-piece.png') as ImageSourcePropType,
  'swim-lavender-sheer-sarong-set': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/swim/swim-lavender-sheer-sarong-set.png') as ImageSourcePropType,
  'tee-cotton-club-logo-white': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/logo-tees/tee-cotton-club-logo-white.png') as ImageSourcePropType,
  'tee-iv-monogram-black': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/logo-tees/tee-iv-monogram-black.png') as ImageSourcePropType,
  'tee-pink-boutique-logo-crop': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/logo-tees/tee-pink-boutique-logo-crop.png') as ImageSourcePropType,
  'tee-rhinestone-logo-baby': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/logo-tees/tee-rhinestone-logo-baby.png') as ImageSourcePropType,
  'tee-navy-script-crop': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/logo-tees/tee-navy-script-crop.png') as ImageSourcePropType,
  'tee-cream-designer-wordmark': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/logo-tees/tee-cream-designer-wordmark.png') as ImageSourcePropType,
  'tee-gray-varsity-logo-crop': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/logo-tees/tee-gray-varsity-logo-crop.png') as ImageSourcePropType,
  'tee-black-metallic-logo': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/logo-tees/tee-black-metallic-logo.png') as ImageSourcePropType,
  'tee-white-gallery-graphic': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/logo-tees/tee-white-gallery-graphic.png') as ImageSourcePropType,
  'tee-purple-studio-crop': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/logo-tees/tee-purple-studio-crop.png') as ImageSourcePropType,
  'tee-red-ringer-logo': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/logo-tees/tee-red-ringer-logo.png') as ImageSourcePropType,
  'tee-sage-minimal-logo': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/logo-tees/tee-sage-minimal-logo.png') as ImageSourcePropType,
  'gym-black-compression-set': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/gym/gym-black-compression-set.png') as ImageSourcePropType,
  'gym-pink-sports-crop': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/gym/gym-pink-sports-crop.png') as ImageSourcePropType,
  'gym-white-tennis-tank': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/gym/gym-white-tennis-tank.png') as ImageSourcePropType,
  'gym-blue-seamless-crop': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/gym/gym-blue-seamless-crop.png') as ImageSourcePropType,
  'gym-gray-oversized-pump-cover': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/gym/gym-gray-oversized-pump-cover.png') as ImageSourcePropType,
  'gym-green-zip-sports-top': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/gym/gym-green-zip-sports-top.png') as ImageSourcePropType,
  'gym-lavender-yoga-wrap': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/gym/gym-lavender-yoga-wrap.png') as ImageSourcePropType,
  'gym-black-mesh-panel-top': require('./assets/generated/grok/item-cards/logo-gym-swim-drop/gym/gym-black-mesh-panel-top.png') as ImageSourcePropType,
  'soft-white-long-sleeve': require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-white-baby-tee-card.png'),
  'pink-zip-hoodie-closed': require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-oversized-grey-hoodie-card.png'),
  'black-ribbed-turtleneck': require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-black-mesh-long-sleeve-card.png'),
  'buttoned-pink-cardigan': require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-pink-cardigan-crop-card.png'),
  'uniform-sailor-collar-top': require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-sailor-costume-top-card.png'),
  'uniform-maid-ruffle-dress': require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-maid-costume-top-card.png'),
  'dress-latex-red-mini': require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-latex-red-mini-dress-card.png'),
  'white-lace-trim-cami': require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-cream-lace-cami-card.png'),
  'denim-jacket-white-tank': require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-denim-crop-jacket-card.png'),
  'high-waist-mom-jeans': require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-broken-in-blue-jeans-card.png'),
  'low-rise-flare-jeans': require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-low-rise-light-wash-jeans-card.png'),
  'pink-cloud-pajama-shorts': require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-white-pajama-shorts-card.png'),
  'black-studio-leggings': require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-black-yoga-pants-card.png'),
  'ivory-satin-sleep-pants': require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-cream-knit-lounge-pants-card.png'),
  'white-pleated-mini-skirt': require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-red-plaid-pleated-skirt-card.png'),
  'xai-item-cloudberry-dream-thong-card': require('./assets/generated/grok/item-cards/innocent-thongs/xai-item-cloudberry-dream-thong-card.png'),
  'xai-item-daisy-diary-thong-card': require('./assets/generated/grok/item-cards/innocent-thongs/xai-item-daisy-diary-thong-card.png'),
  'xai-item-duckling-bubble-thong-card': require('./assets/generated/grok/item-cards/innocent-thongs/xai-item-duckling-bubble-thong-card.png'),
  'xai-item-butterfly-sticker-thong-card': require('./assets/generated/grok/item-cards/innocent-thongs/xai-item-butterfly-sticker-thong-card.png'),
  'xai-item-moon-milk-thong-card': require('./assets/generated/grok/item-cards/innocent-thongs/xai-item-moon-milk-thong-card.png'),
  'xai-item-cherry-soda-thong-card': require('./assets/generated/grok/item-cards/innocent-thongs/xai-item-cherry-soda-thong-card.png'),
  'xai-item-mint-checker-thong-card': require('./assets/generated/grok/item-cards/innocent-thongs/xai-item-mint-checker-thong-card.png'),
  'xai-item-ladybug-luck-thong-card': require('./assets/generated/grok/item-cards/innocent-thongs/xai-item-ladybug-luck-thong-card.png'),
  'xai-item-cotton-candy-ribbon-thong-card': require('./assets/generated/grok/item-cards/innocent-thongs/xai-item-cotton-candy-ribbon-thong-card.png'),
  'xai-item-peach-puppy-thong-card': require('./assets/generated/grok/item-cards/innocent-thongs/xai-item-peach-puppy-thong-card.png'),
  'midnight-silk-bra-balconette': require('./assets/generated/flux/sets/midnight-silk-bra-balconette.webp') as ImageSourcePropType,
  'midnight-silk-panty-thong': require('./assets/generated/flux/sets/midnight-silk-panty-thong.webp') as ImageSourcePropType,
  'champagne-pearl-bra-demi': require('./assets/generated/flux/sets/champagne-pearl-bra-demi.webp') as ImageSourcePropType,
  'champagne-pearl-panty-cheeky': require('./assets/generated/flux/sets/champagne-pearl-panty-cheeky.webp') as ImageSourcePropType,
  'crimson-velvet-bra-plunge': require('./assets/generated/flux/sets/crimson-velvet-bra-plunge.webp') as ImageSourcePropType,
  'crimson-velvet-panty-string': require('./assets/generated/flux/sets/crimson-velvet-panty-string.webp') as ImageSourcePropType,
  'lilac-love-letter-bra-bralette': require('./assets/generated/flux/sets/lilac-love-letter-bra-bralette.webp') as ImageSourcePropType,
  'lilac-love-letter-panty-cheeky': require('./assets/generated/flux/sets/lilac-love-letter-panty-cheeky.webp') as ImageSourcePropType,
  'leopard-afterparty-bra-longline': require('./assets/generated/flux/sets/leopard-afterparty-bra-longline.webp') as ImageSourcePropType,
  'leopard-afterparty-panty-bikini': require('./assets/generated/flux/sets/leopard-afterparty-panty-bikini.webp') as ImageSourcePropType,
  'bra-black-lace-balconette': require('./assets/generated/flux/dressup/bra-black-lace-balconette.webp') as ImageSourcePropType,
  'bra-white-cotton-starter': require('./assets/generated/flux/dressup/bra-white-cotton-starter.webp') as ImageSourcePropType,
  'bra-pink-heart-print': require('./assets/generated/flux/dressup/bra-pink-heart-print.webp') as ImageSourcePropType,
  'bra-red-satin-plunge': require('./assets/generated/flux/dressup/bra-red-satin-plunge.webp') as ImageSourcePropType,
  'bra-emerald-sports': require('./assets/generated/flux/dressup/bra-emerald-sports.webp') as ImageSourcePropType,
  'panty-black-lace-bikini': require('./assets/generated/flux/dressup/panty-black-lace-bikini.webp') as ImageSourcePropType,
  'panty-white-cotton-brief': require('./assets/generated/flux/dressup/panty-white-cotton-brief.webp') as ImageSourcePropType,
  'panty-pink-heart-cheeky': require('./assets/generated/flux/dressup/panty-pink-heart-cheeky.webp') as ImageSourcePropType,
  'panty-red-satin-string': require('./assets/generated/flux/dressup/panty-red-satin-string.webp') as ImageSourcePropType,
  'panty-leopard-mesh-thong': require('./assets/generated/flux/dressup/panty-leopard-mesh-thong.webp') as ImageSourcePropType,
  'panty-midnight-silk-ripple': require('./assets/generated/flux/panty-backgrounds/panty-midnight-silk-ripple.webp') as ImageSourcePropType,
  'panty-champagne-pearl-vanity': require('./assets/generated/flux/panty-backgrounds/panty-champagne-pearl-vanity.webp') as ImageSourcePropType,
  'panty-crimson-velvet-jewelry-box': require('./assets/generated/flux/panty-backgrounds/panty-crimson-velvet-jewelry-box.webp') as ImageSourcePropType,
  'panty-rose-quartz-bathtub-edge': require('./assets/generated/flux/panty-backgrounds/panty-rose-quartz-bathtub-edge.webp') as ImageSourcePropType,
  'panty-leopard-afterparty-clutch': require('./assets/generated/flux/panty-backgrounds/panty-leopard-afterparty-clutch.webp') as ImageSourcePropType,
  'panty-emerald-satin-orchid': require('./assets/generated/flux/panty-backgrounds/panty-emerald-satin-orchid.webp') as ImageSourcePropType,
  'panty-ivory-morning-window': require('./assets/generated/flux/panty-backgrounds/panty-ivory-morning-window.webp') as ImageSourcePropType,
  'panty-black-lace-mirror-tray': require('./assets/generated/flux/panty-backgrounds/panty-black-lace-mirror-tray.webp') as ImageSourcePropType,
  'panty-lilac-silk-love-letter': require('./assets/generated/flux/panty-backgrounds/panty-lilac-silk-love-letter.webp') as ImageSourcePropType,
  'panty-silver-moonlit-satin': require('./assets/generated/flux/panty-backgrounds/panty-silver-moonlit-satin.webp') as ImageSourcePropType,
  'purple-polka-bow-lace-thong': require('./assets/generated/flux/cute-patterns/purple-polka-bow-lace-thong.webp') as ImageSourcePropType,
  'pink-diagonal-pinstripe-bikini': require('./assets/generated/flux/cute-patterns/pink-diagonal-pinstripe-bikini.webp') as ImageSourcePropType,
  'penguin-icon-cheeky': require('./assets/generated/flux/cute-patterns/penguin-icon-cheeky.webp') as ImageSourcePropType,
  'cherry-picnic-bikini': require('./assets/generated/flux/cute-patterns/cherry-picnic-bikini.webp') as ImageSourcePropType,
  'strawberry-milk-brief': require('./assets/generated/flux/cute-patterns/strawberry-milk-brief.webp') as ImageSourcePropType,
  'pastel-star-bikini': require('./assets/generated/flux/cute-patterns/pastel-star-bikini.webp') as ImageSourcePropType,
  'blue-cloud-bikini': require('./assets/generated/flux/cute-patterns/blue-cloud-bikini.webp') as ImageSourcePropType,
  'pink-bow-print-classic': require('./assets/generated/flux/cute-patterns/pink-bow-print-cheeky.webp') as ImageSourcePropType,
  'daisy-mint-brief': require('./assets/generated/flux/cute-patterns/daisy-mint-brief.webp') as ImageSourcePropType,
  'heart-doodle-bikini': require('./assets/generated/flux/cute-patterns/heart-doodle-bikini.webp') as ImageSourcePropType,
  'item-cherry-picnic-v-cut-card': require('./assets/generated/flux/selected-cards/item-cherry-picnic-v-cut-card.webp') as ImageSourcePropType,
  'item-cherry-picnic-v-cut-card-v2': require('./assets/generated/flux/selected-cards/item-cherry-picnic-v-cut-card-v2.webp') as ImageSourcePropType,
  'item-lilac-letter-lace-trim-20-card': require('./assets/generated/flux/selected-cards/item-lilac-letter-lace-trim-20-card.webp') as ImageSourcePropType,
  'item-celestial-blue-high-leg-card': require('./assets/generated/flux/batch-20-patterns/items/item-celestial-blue-high-leg-card.webp') as ImageSourcePropType,
  'item-lemon-gingham-cheeky-card': require('./assets/generated/flux/batch-20-patterns/items/item-lemon-gingham-cheeky-card.webp') as ImageSourcePropType,
  'item-black-cherry-tanga-card': require('./assets/generated/flux/batch-20-patterns/items/item-black-cherry-tanga-card.webp') as ImageSourcePropType,
  'item-pearl-script-bikini-card': require('./assets/generated/flux/batch-20-patterns/items/item-pearl-script-bikini-card.webp') as ImageSourcePropType,
  'item-mint-clover-hipster-card': require('./assets/generated/flux/batch-20-patterns/items/item-mint-clover-hipster-card.webp') as ImageSourcePropType,
  'item-rose-ribbon-v-cut-card': require('./assets/generated/flux/batch-20-patterns/items/item-rose-ribbon-v-cut-card.webp') as ImageSourcePropType,
  'item-aqua-dolphin-sporty-card': require('./assets/generated/flux/batch-20-patterns/items/item-aqua-dolphin-sporty-card.webp') as ImageSourcePropType,
  'item-vanilla-lace-ruffle-card': require('./assets/generated/flux/batch-20-patterns/items/item-vanilla-lace-ruffle-card.webp') as ImageSourcePropType,
  'item-neon-heart-thong-card': require('./assets/generated/flux/batch-20-patterns/items/item-neon-heart-thong-card.webp') as ImageSourcePropType,
  'item-lavender-butterfly-lace-card': require('./assets/generated/flux/batch-20-patterns/items/item-lavender-butterfly-lace-card.webp') as ImageSourcePropType,
  'item-scarlet-pin-dot-bikini-card': require('./assets/generated/flux/batch-20-patterns/items/item-scarlet-pin-dot-bikini-card.webp') as ImageSourcePropType,
  'item-peach-satin-brief-card': require('./assets/generated/flux/batch-20-patterns/items/item-peach-satin-brief-card.webp') as ImageSourcePropType,
  'item-blueberry-picnic-v-cut-card': require('./assets/generated/flux/batch-20-patterns/items/item-blueberry-picnic-v-cut-card.webp') as ImageSourcePropType,
  'item-black-lace-high-waist-card': require('./assets/generated/flux/batch-20-patterns/items/item-black-lace-high-waist-card.webp') as ImageSourcePropType,
  'item-candy-stripe-cheeky-card': require('./assets/generated/flux/batch-20-patterns/items/item-candy-stripe-cheeky-card.webp') as ImageSourcePropType,
  'item-moon-pearl-tanga-card': require('./assets/generated/flux/batch-20-patterns/items/item-moon-pearl-tanga-card.webp') as ImageSourcePropType,
  'item-emerald-bowless-hipster-card': require('./assets/generated/flux/batch-20-patterns/items/item-emerald-bowless-hipster-card.webp') as ImageSourcePropType,
  'item-white-eyelet-ruffle-card': require('./assets/generated/flux/batch-20-patterns/items/item-white-eyelet-ruffle-card.webp') as ImageSourcePropType,
  'item-pink-cloud-thong-card': require('./assets/generated/flux/batch-20-patterns/items/item-pink-cloud-thong-card.webp') as ImageSourcePropType,
  'item-gold-star-high-leg-card': require('./assets/generated/flux/batch-20-patterns/items/item-gold-star-high-leg-card.webp') as ImageSourcePropType,
  'xai-drop50-tropic-orchid-v-string-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-tropic-orchid-v-string-card.png') as ImageSourcePropType,
  'xai-drop50-hibiscus-lagoon-bikini-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-hibiscus-lagoon-bikini-card.png') as ImageSourcePropType,
  'xai-drop50-banana-leaf-cheeky-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-banana-leaf-cheeky-card.png') as ImageSourcePropType,
  'xai-drop50-papaya-satin-tanga-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-papaya-satin-tanga-card.png') as ImageSourcePropType,
  'xai-drop50-coconut-lace-hipster-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-coconut-lace-hipster-card.png') as ImageSourcePropType,
  'xai-drop50-dove-ribbon-brief-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-dove-ribbon-brief-card.png') as ImageSourcePropType,
  'xai-drop50-bluebell-eyelet-bikini-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-bluebell-eyelet-bikini-card.png') as ImageSourcePropType,
  'xai-drop50-rosewater-lace-thong-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-rosewater-lace-thong-card.png') as ImageSourcePropType,
  'xai-drop50-pearl-dot-french-knicker-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-pearl-dot-french-knicker-card.png') as ImageSourcePropType,
  'xai-drop50-lavender-macaron-tanga-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-lavender-macaron-tanga-card.png') as ImageSourcePropType,
  'xai-drop50-black-diamond-mesh-thong-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-black-diamond-mesh-thong-card.png') as ImageSourcePropType,
  'xai-drop50-scarlet-lacquer-string-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-scarlet-lacquer-string-card.png') as ImageSourcePropType,
  'xai-drop50-midnight-corset-high-waist-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-midnight-corset-high-waist-card.png') as ImageSourcePropType,
  'xai-drop50-champagne-sheer-brazilian-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-champagne-sheer-brazilian-card.png') as ImageSourcePropType,
  'xai-drop50-emerald-serpent-v-cut-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-emerald-serpent-v-cut-card.png') as ImageSourcePropType,
  'xai-drop50-cotton-candy-gingham-brief-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-cotton-candy-gingham-brief-card.png') as ImageSourcePropType,
  'xai-drop50-lemon-sorbet-cheeky-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-lemon-sorbet-cheeky-card.png') as ImageSourcePropType,
  'xai-drop50-strawberry-eyelet-thong-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-strawberry-eyelet-thong-card.png') as ImageSourcePropType,
  'xai-drop50-mint-bow-boyshort-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-mint-bow-boyshort-card.png') as ImageSourcePropType,
  'xai-drop50-peach-chiffon-ruffle-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-peach-chiffon-ruffle-card.png') as ImageSourcePropType,
  'xai-drop50-silver-moon-mesh-tanga-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-silver-moon-mesh-tanga-card.png') as ImageSourcePropType,
  'xai-drop50-pink-champagne-lace-bikini-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-pink-champagne-lace-bikini-card.png') as ImageSourcePropType,
  'xai-drop50-plum-velvet-cheeky-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-plum-velvet-cheeky-card.png') as ImageSourcePropType,
  'xai-drop50-aqua-glass-thong-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-aqua-glass-thong-card.png') as ImageSourcePropType,
  'xai-drop50-white-tiger-blue-lace-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-white-tiger-blue-lace-card.png') as ImageSourcePropType,
  'xai-drop50-gold-foil-v-string-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-gold-foil-v-string-card.png') as ImageSourcePropType,
  'xai-drop50-red-bow-dot-tap-panty-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-red-bow-dot-tap-panty-card.png') as ImageSourcePropType,
  'xai-drop50-black-rose-garter-thong-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-black-rose-garter-thong-card.png') as ImageSourcePropType,
  'xai-drop50-neon-lime-fishnet-tanga-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-neon-lime-fishnet-tanga-card.png') as ImageSourcePropType,
  'xai-drop50-soft-cloud-hipster-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-soft-cloud-hipster-card.png') as ImageSourcePropType,
  'xai-drop50-cherry-black-satin-string-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-cherry-black-satin-string-card.png') as ImageSourcePropType,
  'xai-drop50-dainty-lilac-bikini-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-dainty-lilac-bikini-card.png') as ImageSourcePropType,
  'xai-drop50-opal-sheer-high-leg-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-opal-sheer-high-leg-card.png') as ImageSourcePropType,
  'xai-drop50-brown-sugar-satin-cheeky-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-brown-sugar-satin-cheeky-card.png') as ImageSourcePropType,
  'xai-drop50-ruby-lace-cage-thong-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-ruby-lace-cage-thong-card.png') as ImageSourcePropType,
  'xai-drop50-teal-peacock-brazilian-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-teal-peacock-brazilian-card.png') as ImageSourcePropType,
  'xai-drop50-white-pompom-bikini-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-white-pompom-bikini-card.png') as ImageSourcePropType,
  'xai-drop50-raspberry-mesh-cheeky-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-raspberry-mesh-cheeky-card.png') as ImageSourcePropType,
  'xai-drop50-pearl-chain-v-cut-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-pearl-chain-v-cut-card.png') as ImageSourcePropType,
  'xai-drop50-denim-blue-cotton-tanga-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-denim-blue-cotton-tanga-card.png') as ImageSourcePropType,
  'xai-drop50-pink-leopard-lace-thong-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-pink-leopard-lace-thong-card.png') as ImageSourcePropType,
  'xai-drop50-buttercream-pointelle-brief-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-buttercream-pointelle-brief-card.png') as ImageSourcePropType,
  'xai-drop50-violet-star-mesh-string-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-violet-star-mesh-string-card.png') as ImageSourcePropType,
  'xai-drop50-orange-marigold-bikini-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-orange-marigold-bikini-card.png') as ImageSourcePropType,
  'xai-drop50-ice-blue-lace-high-waist-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-ice-blue-lace-high-waist-card.png') as ImageSourcePropType,
  'xai-drop50-black-satin-bowless-tanga-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-black-satin-bowless-tanga-card.png') as ImageSourcePropType,
  'xai-drop50-pink-rhinestone-cheeky-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-pink-rhinestone-cheeky-card.png') as ImageSourcePropType,
  'xai-drop50-sea-pearl-boyshort-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-sea-pearl-boyshort-card.png') as ImageSourcePropType,
  'xai-drop50-vanilla-red-piping-thong-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-vanilla-red-piping-thong-card.png') as ImageSourcePropType,
  'xai-drop50-over-the-top-valentine-string-card': require('./assets/generated/grok/item-cards/panty-drop-50/xai-drop50-over-the-top-valentine-string-card.png') as ImageSourcePropType,
  "xai-expansion-ankle-ribbon-bells-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-ankle-ribbon-bells-card.png'),
  "xai-expansion-aqua-mermaid-fishnet-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-aqua-mermaid-fishnet-card.png'),
  "xai-expansion-aqua-sheer-anklets-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-aqua-sheer-anklets-card.png'),
  "xai-expansion-aqua-sheer-balconette-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-aqua-sheer-balconette-card.png'),
  "xai-expansion-black-bow-anklets-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-black-bow-anklets-card.png'),
  "xai-expansion-black-cat-eye-sunglasses-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-black-cat-eye-sunglasses-card.png'),
  "xai-expansion-black-charm-necklace-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-black-charm-necklace-card.png'),
  "xai-expansion-black-heart-backseam-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-black-heart-backseam-card.png'),
  "xai-expansion-black-lace-choker-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-black-lace-choker-card.png'),
  "xai-expansion-black-lace-gloves-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-black-lace-gloves-card.png'),
  "xai-expansion-black-lace-tights-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-black-lace-tights-card.png'),
  "xai-expansion-black-mesh-demi-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-black-mesh-demi-card.png'),
  "xai-expansion-black-opaque-tights-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-black-opaque-tights-card.png'),
  "xai-expansion-black-patent-clutch-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-black-patent-clutch-card.png'),
  "xai-expansion-black-red-stripe-knee-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-black-red-stripe-knee-card.png'),
  "xai-expansion-black-rhinestone-tights-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-black-rhinestone-tights-card.png'),
  "xai-expansion-black-ribbon-waist-bow-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-black-ribbon-waist-bow-card.png'),
  "xai-expansion-black-satin-garter-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-black-satin-garter-card.png'),
  "xai-expansion-black-satin-minimal-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-black-satin-minimal-card.png'),
  "xai-expansion-black-sheer-thigh-highs-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-black-sheer-thigh-highs-card.png'),
  "xai-expansion-blue-cloud-slouch-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-blue-cloud-slouch-card.png'),
  "xai-expansion-blue-cloud-triangle-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-blue-cloud-triangle-card.png'),
  "xai-expansion-blue-ribbon-choker-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-blue-ribbon-choker-card.png'),
  "xai-expansion-blue-star-knee-socks-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-blue-star-knee-socks-card.png'),
  "xai-expansion-burgundy-backseam-stockings-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-burgundy-backseam-stockings-card.png'),
  "xai-expansion-buttercream-ribbed-cami-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-buttercream-ribbed-cami-card.png'),
  "xai-expansion-buttercream-slouch-socks-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-buttercream-slouch-socks-card.png'),
  "xai-expansion-butterfly-hairpins-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-butterfly-hairpins-card.png'),
  "xai-expansion-cat-ear-headband-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-cat-ear-headband-card.png'),
  "xai-expansion-champagne-pearl-demi-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-champagne-pearl-demi-card.png'),
  "xai-expansion-champagne-shimmer-pantyhose-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-champagne-shimmer-pantyhose-card.png'),
  "xai-expansion-cherry-crew-socks-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-cherry-crew-socks-card.png'),
  "xai-expansion-coconut-lace-bralette-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-coconut-lace-bralette-card.png'),
  "xai-expansion-cream-ribbed-thigh-highs-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-cream-ribbed-thigh-highs-card.png'),
  "xai-expansion-crystal-phone-charm-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-crystal-phone-charm-card.png'),
  "xai-expansion-crystal-tiara-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-crystal-tiara-card.png'),
  "xai-expansion-denim-blue-cotton-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-denim-blue-cotton-card.png'),
  "xai-expansion-emerald-satin-bow-thighs-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-emerald-satin-bow-thighs-card.png'),
  "xai-expansion-emerald-sports-luxe-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-emerald-sports-luxe-card.png'),
  "xai-expansion-fishnet-stockings-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-fishnet-stockings-card.png'),
  "xai-expansion-flower-crown-mini-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-flower-crown-mini-card.png'),
  "xai-expansion-gold-anklet-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-gold-anklet-card.png'),
  "xai-expansion-gold-arm-cuff-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-gold-arm-cuff-card.png'),
  "xai-expansion-gold-body-chain-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-gold-body-chain-card.png'),
  "xai-expansion-gold-chain-belt-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-gold-chain-belt-card.png'),
  "xai-expansion-gold-foil-triangle-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-gold-foil-triangle-card.png'),
  "xai-expansion-gold-glitter-anklets-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-gold-glitter-anklets-card.png'),
  "xai-expansion-gold-hoop-earrings-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-gold-hoop-earrings-card.png'),
  "xai-expansion-green-clover-anklets-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-green-clover-anklets-card.png'),
  "xai-expansion-heart-locket-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-heart-locket-card.png'),
  "xai-expansion-hot-pink-opaque-tights-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-hot-pink-opaque-tights-card.png'),
  "xai-expansion-hot-pink-rhinestone-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-hot-pink-rhinestone-card.png'),
  "xai-expansion-ice-blue-lace-longline-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-ice-blue-lace-longline-card.png'),
  "xai-expansion-ivory-balconette-lace-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-ivory-balconette-lace-card.png'),
  "xai-expansion-ivory-crochet-crew-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-ivory-crochet-crew-card.png'),
  "xai-expansion-ivory-lace-thigh-highs-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-ivory-lace-thigh-highs-card.png'),
  "xai-expansion-lavender-ribbon-crew-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-lavender-ribbon-crew-card.png'),
  "xai-expansion-lavender-sheer-tights-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-lavender-sheer-tights-card.png'),
  "xai-expansion-lavender-triangle-lace-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-lavender-triangle-lace-card.png'),
  "xai-expansion-leopard-lace-plunge-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-leopard-lace-plunge-card.png'),
  "xai-expansion-leopard-sheer-tights-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-leopard-sheer-tights-card.png'),
  "xai-expansion-leopard-silk-scarf-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-leopard-silk-scarf-card.png'),
  "xai-expansion-midnight-star-bralette-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-midnight-star-bralette-card.png'),
  "xai-expansion-mint-cable-knit-socks-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-mint-cable-knit-socks-card.png'),
  "xai-expansion-mint-soft-bralette-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-mint-soft-bralette-card.png'),
  "xai-expansion-navy-star-knee-socks-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-navy-star-knee-socks-card.png'),
  "xai-expansion-nude-ultrasheer-pantyhose-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-nude-ultrasheer-pantyhose-card.png'),
  "xai-expansion-opal-sheer-plunge-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-opal-sheer-plunge-card.png'),
  "xai-expansion-orange-floral-crew-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-orange-floral-crew-card.png'),
  "xai-expansion-orange-marigold-softcup-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-orange-marigold-softcup-card.png'),
  "xai-expansion-over-the-top-valentine-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-over-the-top-valentine-card.png'),
  "xai-expansion-pearl-anklet-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pearl-anklet-card.png'),
  "xai-expansion-pearl-belly-chain-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pearl-belly-chain-card.png'),
  "xai-expansion-pearl-chain-tights-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-pearl-chain-tights-card.png'),
  "xai-expansion-pearl-drop-earrings-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pearl-drop-earrings-card.png'),
  "xai-expansion-pearl-hair-comb-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pearl-hair-comb-card.png'),
  "xai-expansion-pink-bow-hairclip-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pink-bow-hairclip-card.png'),
  "xai-expansion-pink-bunny-ear-headband-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pink-bunny-ear-headband-card.png'),
  "xai-expansion-pink-fishnet-tights-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-pink-fishnet-tights-card.png'),
  "xai-expansion-pink-fluffy-cuffs-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pink-fluffy-cuffs-card.png'),
  "xai-expansion-pink-heart-crew-socks-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-pink-heart-crew-socks-card.png'),
  "xai-expansion-pink-heart-demi-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-pink-heart-demi-card.png'),
  "xai-expansion-pink-heart-sunglasses-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pink-heart-sunglasses-card.png'),
  "xai-expansion-pink-lace-cuffs-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pink-lace-cuffs-card.png'),
  "xai-expansion-pink-makeup-pouch-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pink-makeup-pouch-card.png'),
  "xai-expansion-pink-phone-case-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pink-phone-case-card.png'),
  "xai-expansion-pink-polka-pantyhose-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-pink-polka-pantyhose-card.png'),
  "xai-expansion-pink-satin-choker-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pink-satin-choker-card.png'),
  "xai-expansion-pink-satin-garter-stockings-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-pink-satin-garter-stockings-card.png'),
  "xai-expansion-pink-waist-ribbon-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-pink-waist-ribbon-card.png'),
  "xai-expansion-plum-sheer-stockings-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-plum-sheer-stockings-card.png'),
  "xai-expansion-plum-velvet-bustier-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-plum-velvet-bustier-card.png'),
  "xai-expansion-polka-dot-tights-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-polka-dot-tights-card.png'),
  "xai-expansion-rainbow-stripe-crew-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-rainbow-stripe-crew-card.png'),
  "xai-expansion-raspberry-mesh-demi-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-raspberry-mesh-demi-card.png'),
  "xai-expansion-red-backseam-pantyhose-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-red-backseam-pantyhose-card.png'),
  "xai-expansion-red-fishnet-stockings-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-red-fishnet-stockings-card.png'),
  "xai-expansion-red-heart-clutch-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-red-heart-clutch-card.png'),
  "xai-expansion-red-lace-anklets-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-red-lace-anklets-card.png'),
  "xai-expansion-red-rhinestone-garter-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-red-rhinestone-garter-card.png'),
  "xai-expansion-red-satin-gloves-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-red-satin-gloves-card.png'),
  "xai-expansion-rhinestone-body-stickers-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-rhinestone-body-stickers-card.png'),
  "xai-expansion-rose-gold-bracelet-stack-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-rose-gold-bracelet-stack-card.png'),
  "xai-expansion-rose-lace-anklets-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-rose-lace-anklets-card.png'),
  "xai-expansion-rose-satin-plunge-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-rose-satin-plunge-card.png'),
  "xai-expansion-ruby-belly-ring-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-ruby-belly-ring-card.png'),
  "xai-expansion-ruby-cage-balconette-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-ruby-cage-balconette-card.png'),
  "xai-expansion-ruby-heart-necklace-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-ruby-heart-necklace-card.png'),
  "xai-expansion-satin-scrunchie-ivory-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-satin-scrunchie-ivory-card.png'),
  "xai-expansion-scarlet-corset-longline-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-scarlet-corset-longline-card.png'),
  "xai-expansion-silk-scarf-rose-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-silk-scarf-rose-card.png'),
  "xai-expansion-silver-belly-ring-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-silver-belly-ring-card.png'),
  "xai-expansion-silver-chain-belt-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-silver-chain-belt-card.png'),
  "xai-expansion-silver-lurex-knee-socks-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-silver-lurex-knee-socks-card.png'),
  "xai-expansion-silver-star-earrings-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-silver-star-earrings-card.png'),
  "xai-expansion-silver-waist-pearls-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-silver-waist-pearls-card.png'),
  "xai-expansion-teal-argyle-knee-socks-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-teal-argyle-knee-socks-card.png'),
  "xai-expansion-teal-peacock-longline-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-teal-peacock-longline-card.png'),
  "xai-expansion-vanilla-red-piping-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-vanilla-red-piping-card.png'),
  "xai-expansion-velvet-scrunchie-plum-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-velvet-scrunchie-plum-card.png'),
  "xai-expansion-violet-moon-tights-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-violet-moon-tights-card.png'),
  "xai-expansion-violet-star-mesh-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-violet-star-mesh-card.png'),
  "xai-expansion-white-ankle-ruffle-socks-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-white-ankle-ruffle-socks-card.png'),
  "xai-expansion-white-bow-thigh-highs-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-white-bow-thigh-highs-card.png'),
  "xai-expansion-white-eyelet-cotton-card": require('./assets/generated/grok/item-cards/closet-expansion-130/bras/xai-expansion-white-eyelet-cotton-card.png'),
  "xai-expansion-white-knee-socks-blue-bow-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-white-knee-socks-blue-bow-card.png'),
  "xai-expansion-white-lace-garter-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-white-lace-garter-card.png'),
  "xai-expansion-white-satin-gloves-card": require('./assets/generated/grok/item-cards/closet-expansion-130/accessories/xai-expansion-white-satin-gloves-card.png'),
  "xai-expansion-white-sheer-floral-tights-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-white-sheer-floral-tights-card.png'),
  "xai-expansion-white-sheer-pantyhose-card": require('./assets/generated/grok/item-cards/closet-expansion-130/hosiery/xai-expansion-white-sheer-pantyhose-card.png'),
  "xai-vintage-black-cuban-heel-stockings-card": require('./assets/generated/grok/item-cards/vintage-product-drop/hosiery/xai-vintage-black-cuban-heel-stockings-card.png'),
  "xai-vintage-black-deco-garter-panty-card": require('./assets/generated/grok/item-cards/vintage-product-drop/panties/xai-vintage-black-deco-garter-panty-card.png'),
  "xai-vintage-black-lace-anklet-socks-card": require('./assets/generated/grok/item-cards/vintage-product-drop/hosiery/xai-vintage-black-lace-anklet-socks-card.png'),
  "xai-vintage-black-noir-balconette-bra-card": require('./assets/generated/grok/item-cards/vintage-product-drop/bras/xai-vintage-black-noir-balconette-bra-card.png'),
  "xai-vintage-black-velvet-bow-choker-card": require('./assets/generated/grok/item-cards/vintage-product-drop/accessories/xai-vintage-black-velvet-bow-choker-card.png'),
  "xai-vintage-blue-sheer-dot-tights-card": require('./assets/generated/grok/item-cards/vintage-product-drop/hosiery/xai-vintage-blue-sheer-dot-tights-card.png'),
  "xai-vintage-cat-eye-sunglasses-cream-card": require('./assets/generated/grok/item-cards/vintage-product-drop/accessories/xai-vintage-cat-eye-sunglasses-cream-card.png'),
  "xai-vintage-champagne-corset-bustier-bra-card": require('./assets/generated/grok/item-cards/vintage-product-drop/bras/xai-vintage-champagne-corset-bustier-bra-card.png'),
  "xai-vintage-champagne-glimmer-pantyhose-card": require('./assets/generated/grok/item-cards/vintage-product-drop/hosiery/xai-vintage-champagne-glimmer-pantyhose-card.png'),
  "xai-vintage-cream-cable-knee-socks-card": require('./assets/generated/grok/item-cards/vintage-product-drop/hosiery/xai-vintage-cream-cable-knee-socks-card.png'),
  "xai-vintage-cream-eyelet-day-bra-card": require('./assets/generated/grok/item-cards/vintage-product-drop/bras/xai-vintage-cream-eyelet-day-bra-card.png'),
  "xai-vintage-cream-lace-french-knicker-card": require('./assets/generated/grok/item-cards/vintage-product-drop/panties/xai-vintage-cream-lace-french-knicker-card.png'),
  "xai-vintage-emerald-cabaret-demi-bra-card": require('./assets/generated/grok/item-cards/vintage-product-drop/bras/xai-vintage-emerald-cabaret-demi-bra-card.png'),
  "xai-vintage-emerald-fan-brazilian-card": require('./assets/generated/grok/item-cards/vintage-product-drop/panties/xai-vintage-emerald-fan-brazilian-card.png'),
  "xai-vintage-emerald-feather-fan-card": require('./assets/generated/grok/item-cards/vintage-product-drop/accessories/xai-vintage-emerald-feather-fan-card.png'),
  "xai-vintage-gold-compact-mirror-card": require('./assets/generated/grok/item-cards/vintage-product-drop/accessories/xai-vintage-gold-compact-mirror-card.png'),
  "xai-vintage-ivory-high-waist-brief-card": require('./assets/generated/grok/item-cards/vintage-product-drop/panties/xai-vintage-ivory-high-waist-brief-card.png'),
  "xai-vintage-ivory-lace-gloves-card": require('./assets/generated/grok/item-cards/vintage-product-drop/accessories/xai-vintage-ivory-lace-gloves-card.png'),
  "xai-vintage-ivory-lace-top-stockings-card": require('./assets/generated/grok/item-cards/vintage-product-drop/hosiery/xai-vintage-ivory-lace-top-stockings-card.png'),
  "xai-vintage-lavender-cameo-cheeky-card": require('./assets/generated/grok/item-cards/vintage-product-drop/panties/xai-vintage-lavender-cameo-cheeky-card.png'),
  "xai-vintage-lavender-ribbon-knee-socks-card": require('./assets/generated/grok/item-cards/vintage-product-drop/hosiery/xai-vintage-lavender-ribbon-knee-socks-card.png'),
  "xai-vintage-lavender-tea-rose-bralette-card": require('./assets/generated/grok/item-cards/vintage-product-drop/bras/xai-vintage-lavender-tea-rose-bralette-card.png'),
  "xai-vintage-mint-pinup-halter-bra-card": require('./assets/generated/grok/item-cards/vintage-product-drop/bras/xai-vintage-mint-pinup-halter-bra-card.png'),
  "xai-vintage-mint-ribbon-bikini-card": require('./assets/generated/grok/item-cards/vintage-product-drop/panties/xai-vintage-mint-ribbon-bikini-card.png'),
  "xai-vintage-peach-honeymoon-tanga-card": require('./assets/generated/grok/item-cards/vintage-product-drop/panties/xai-vintage-peach-honeymoon-tanga-card.png'),
  "xai-vintage-pearl-vanity-choker-card": require('./assets/generated/grok/item-cards/vintage-product-drop/accessories/xai-vintage-pearl-vanity-choker-card.png'),
  "xai-vintage-pink-ankle-bobby-socks-card": require('./assets/generated/grok/item-cards/vintage-product-drop/hosiery/xai-vintage-pink-ankle-bobby-socks-card.png'),
  "xai-vintage-pink-curlers-set-card": require('./assets/generated/grok/item-cards/vintage-product-drop/accessories/xai-vintage-pink-curlers-set-card.png'),
  "xai-vintage-pink-rose-tap-panty-card": require('./assets/generated/grok/item-cards/vintage-product-drop/panties/xai-vintage-pink-rose-tap-panty-card.png'),
  "xai-vintage-powder-blue-longline-girdle-bra-card": require('./assets/generated/grok/item-cards/vintage-product-drop/bras/xai-vintage-powder-blue-longline-girdle-bra-card.png'),
  "xai-vintage-powder-blue-ruffle-bloomer-card": require('./assets/generated/grok/item-cards/vintage-product-drop/panties/xai-vintage-powder-blue-ruffle-bloomer-card.png'),
  "xai-vintage-red-fishnet-seamed-tights-card": require('./assets/generated/grok/item-cards/vintage-product-drop/hosiery/xai-vintage-red-fishnet-seamed-tights-card.png'),
  "xai-vintage-red-pin-dot-high-leg-card": require('./assets/generated/grok/item-cards/vintage-product-drop/panties/xai-vintage-red-pin-dot-high-leg-card.png'),
  "xai-vintage-red-satin-hair-scarf-card": require('./assets/generated/grok/item-cards/vintage-product-drop/accessories/xai-vintage-red-satin-hair-scarf-card.png'),
  "xai-vintage-red-starlet-plunge-bra-card": require('./assets/generated/grok/item-cards/vintage-product-drop/bras/xai-vintage-red-starlet-plunge-bra-card.png'),
  "xai-vintage-rose-cameo-brooch-card": require('./assets/generated/grok/item-cards/vintage-product-drop/accessories/xai-vintage-rose-cameo-brooch-card.png'),
  "xai-vintage-rose-ribbon-softcup-bra-card": require('./assets/generated/grok/item-cards/vintage-product-drop/bras/xai-vintage-rose-ribbon-softcup-bra-card.png'),
  "xai-vintage-seamed-nude-stockings-card": require('./assets/generated/grok/item-cards/vintage-product-drop/hosiery/xai-vintage-seamed-nude-stockings-card.png'),
  "xai-vintage-vintage-ivory-bullet-bra-card": require('./assets/generated/grok/item-cards/vintage-product-drop/bras/xai-vintage-vintage-ivory-bullet-bra-card.png'),
  "xai-vintage-white-ribbon-garter-card": require('./assets/generated/grok/item-cards/vintage-product-drop/accessories/xai-vintage-white-ribbon-garter-card.png'),
  "xai-pants-tattoos-angel-number-tattoo-sheet-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/accessories/xai-pants-tattoos-angel-number-tattoo-sheet-card.png'),
  "xai-pants-tattoos-ankle-star-tattoo-sheet-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/accessories/xai-pants-tattoos-ankle-star-tattoo-sheet-card.png'),
  "xai-pants-tattoos-black-skinny-jeans-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-black-skinny-jeans-card.png'),
  "xai-pants-tattoos-black-yoga-pants-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-black-yoga-pants-card.png'),
  "xai-pants-tattoos-broken-in-blue-jeans-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-broken-in-blue-jeans-card.png'),
  "xai-pants-tattoos-butterfly-hip-tattoo-sheet-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/accessories/xai-pants-tattoos-butterfly-hip-tattoo-sheet-card.png'),
  "xai-pants-tattoos-cherry-satin-lounge-shorts-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-cherry-satin-lounge-shorts-card.png'),
  "xai-pants-tattoos-cherry-stamp-tattoo-sheet-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/accessories/xai-pants-tattoos-cherry-stamp-tattoo-sheet-card.png'),
  "xai-pants-tattoos-cream-knit-lounge-pants-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-cream-knit-lounge-pants-card.png'),
  "xai-pants-tattoos-denim-cutoff-shorts-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-denim-cutoff-shorts-card.png'),
  "xai-pants-tattoos-grey-smile-pajama-pants-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-grey-smile-pajama-pants-card.png'),
  "xai-pants-tattoos-leopard-silk-pajama-pants-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-leopard-silk-pajama-pants-card.png'),
  "xai-pants-tattoos-lipstick-kiss-tattoo-sheet-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/accessories/xai-pants-tattoos-lipstick-kiss-tattoo-sheet-card.png'),
  "xai-pants-tattoos-low-rise-light-wash-jeans-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-low-rise-light-wash-jeans-card.png'),
  "xai-pants-tattoos-lower-back-bow-tattoo-sheet-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/accessories/xai-pants-tattoos-lower-back-bow-tattoo-sheet-card.png'),
  "xai-pants-tattoos-old-grey-pajama-shorts-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-old-grey-pajama-shorts-card.png'),
  "xai-pants-tattoos-pink-cloud-pajama-pants-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-pink-cloud-pajama-pants-card.png'),
  "xai-pants-tattoos-pink-flare-yoga-pants-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-pink-flare-yoga-pants-card.png'),
  "xai-pants-tattoos-plaid-sleep-shorts-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-plaid-sleep-shorts-card.png'),
  "xai-pants-tattoos-rhinestone-belt-chain-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/accessories/xai-pants-tattoos-rhinestone-belt-chain-card.png'),
  "xai-pants-tattoos-rose-vine-tattoo-sheet-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/accessories/xai-pants-tattoos-rose-vine-tattoo-sheet-card.png'),
  "xai-pants-tattoos-tiny-heart-tattoo-sheet-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/accessories/xai-pants-tattoos-tiny-heart-tattoo-sheet-card.png'),
  "xai-pants-tattoos-whale-tail-jeans-accessory-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/accessories/xai-pants-tattoos-whale-tail-jeans-accessory-card.png'),
  "xai-pants-tattoos-white-cropped-jeans-card": require('./assets/generated/grok/item-cards/pants-tattoos-drop/pants/xai-pants-tattoos-white-cropped-jeans-card.png'),
  "xai-hair-clothes-angel-costume-top-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-angel-costume-top-card.png'),
  "xai-hair-clothes-angled-bob-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-angled-bob-card.png'),
  "xai-hair-clothes-aqua-blue-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-aqua-blue-card.png'),
  "xai-hair-clothes-baby-bangs-bob-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-baby-bangs-bob-card.png'),
  "xai-hair-clothes-banana-clip-cascade-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-banana-clip-cascade-card.png'),
  "xai-hair-clothes-bandana-bangs-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-bandana-bangs-card.png'),
  "xai-hair-clothes-beach-wet-waves-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-beach-wet-waves-card.png'),
  "xai-hair-clothes-big-pageant-curls-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-big-pageant-curls-card.png'),
  "xai-hair-clothes-black-flare-yoga-pants-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-black-flare-yoga-pants-card.png'),
  "xai-hair-clothes-black-lace-bodysuit-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-black-lace-bodysuit-card.png'),
  "xai-hair-clothes-black-lace-maxi-skirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-black-lace-maxi-skirt-card.png'),
  "xai-hair-clothes-black-latex-catsuit-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-black-latex-catsuit-card.png'),
  "xai-hair-clothes-black-latex-mini-skirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-black-latex-mini-skirt-card.png'),
  "xai-hair-clothes-black-latex-shorts-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-black-latex-shorts-card.png'),
  "xai-hair-clothes-black-mesh-long-sleeve-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-black-mesh-long-sleeve-card.png'),
  "xai-hair-clothes-black-slit-midi-skirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-black-slit-midi-skirt-card.png'),
  "xai-hair-clothes-blue-black-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-blue-black-card.png'),
  "xai-hair-clothes-blunt-lob-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-blunt-lob-card.png'),
  "xai-hair-clothes-bow-stacked-bun-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-bow-stacked-bun-card.png'),
  "xai-hair-clothes-braided-bun-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-braided-bun-card.png'),
  "xai-hair-clothes-braided-crown-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-braided-crown-card.png'),
  "xai-hair-clothes-braided-high-pony-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-braided-high-pony-card.png'),
  "xai-hair-clothes-bubble-pony-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-bubble-pony-card.png'),
  "xai-hair-clothes-bunny-bodysuit-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-bunny-bodysuit-card.png'),
  "xai-hair-clothes-butter-blonde-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-butter-blonde-card.png'),
  "xai-hair-clothes-butterfly-layers-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-butterfly-layers-card.png'),
  "xai-hair-clothes-cherry-cola-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-cherry-cola-card.png'),
  "xai-hair-clothes-chocolate-brown-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-chocolate-brown-card.png'),
  "xai-hair-clothes-claw-clip-twist-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-claw-clip-twist-card.png'),
  "xai-hair-clothes-copper-red-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-copper-red-card.png'),
  "xai-hair-clothes-cornrow-heart-part-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-cornrow-heart-part-card.png'),
  "xai-hair-clothes-cowgirl-tie-top-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-cowgirl-tie-top-card.png'),
  "xai-hair-clothes-cream-lace-bloomers-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-cream-lace-bloomers-card.png'),
  "xai-hair-clothes-cream-lace-cami-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-cream-lace-cami-card.png'),
  "xai-hair-clothes-cream-maxi-skirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-cream-maxi-skirt-card.png'),
  "xai-hair-clothes-crimped-y2k-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-crimped-y2k-card.png'),
  "xai-hair-clothes-curly-bangs-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-curly-bangs-card.png'),
  "xai-hair-clothes-curtain-bang-blowout-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-curtain-bang-blowout-card.png'),
  "xai-hair-clothes-defined-ringlet-bob-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-defined-ringlet-bob-card.png'),
  "xai-hair-clothes-denim-crop-jacket-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-denim-crop-jacket-card.png'),
  "xai-hair-clothes-denim-micro-skirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-denim-micro-skirt-card.png'),
  "xai-hair-clothes-devil-costume-top-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-devil-costume-top-card.png'),
  "xai-hair-clothes-double-dutch-braids-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-double-dutch-braids-card.png'),
  "xai-hair-clothes-espresso-brunette-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-espresso-brunette-card.png'),
  "xai-hair-clothes-flower-clip-bob-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-flower-clip-bob-card.png'),
  "xai-hair-clothes-french-bob-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-french-bob-card.png'),
  "xai-hair-clothes-frizz-serum-smooth-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-frizz-serum-smooth-card.png'),
  "xai-hair-clothes-glossy-extension-length-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-glossy-extension-length-card.png'),
  "xai-hair-clothes-goddess-braids-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-goddess-braids-card.png'),
  "xai-hair-clothes-grey-sweat-shorts-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-grey-sweat-shorts-card.png'),
  "xai-hair-clothes-gym-braid-pony-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-gym-braid-pony-card.png'),
  "xai-hair-clothes-half-up-bow-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-half-up-bow-card.png'),
  "xai-hair-clothes-heart-clip-waves-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-heart-clip-waves-card.png'),
  "xai-hair-clothes-high-messy-pony-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-high-messy-pony-card.png'),
  "xai-hair-clothes-high-pony-swoop-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-high-pony-swoop-card.png'),
  "xai-hair-clothes-honey-bronde-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-honey-bronde-card.png'),
  "xai-hair-clothes-ivory-sheer-peasant-top-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-ivory-sheer-peasant-top-card.png'),
  "xai-hair-clothes-jet-black-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-jet-black-card.png'),
  "xai-hair-clothes-latex-black-crop-top-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-latex-black-crop-top-card.png'),
  "xai-hair-clothes-latex-pink-bustier-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-latex-pink-bustier-card.png'),
  "xai-hair-clothes-latex-red-mini-dress-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-latex-red-mini-dress-card.png'),
  "xai-hair-clothes-lavender-mist-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-lavender-mist-card.png'),
  "xai-hair-clothes-layered-razor-cut-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-layered-razor-cut-card.png'),
  "xai-hair-clothes-leopard-mesh-skirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-leopard-mesh-skirt-card.png'),
  "xai-hair-clothes-leopard-satin-cami-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-leopard-satin-cami-card.png'),
  "xai-hair-clothes-long-box-braids-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-long-box-braids-card.png'),
  "xai-hair-clothes-long-fishtail-braid-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-long-fishtail-braid-card.png'),
  "xai-hair-clothes-long-hime-cut-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-long-hime-cut-card.png'),
  "xai-hair-clothes-long-mermaid-waves-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-long-mermaid-waves-card.png'),
  "xai-hair-clothes-long-straight-bangs-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-long-straight-bangs-card.png'),
  "xai-hair-clothes-long-v-cut-layers-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-long-v-cut-layers-card.png'),
  "xai-hair-clothes-loose-pigtail-braids-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-loose-pigtail-braids-card.png'),
  "xai-hair-clothes-loose-top-knot-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-loose-top-knot-card.png'),
  "xai-hair-clothes-low-chignon-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-low-chignon-card.png'),
  "xai-hair-clothes-low-loose-pony-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-low-loose-pony-card.png'),
  "xai-hair-clothes-low-rise-cargo-pants-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-low-rise-cargo-pants-card.png'),
  "xai-hair-clothes-maid-costume-top-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-maid-costume-top-card.png'),
  "xai-hair-clothes-messy-breakup-bun-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-messy-breakup-bun-card.png'),
  "xai-hair-clothes-messy-half-bun-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-messy-half-bun-card.png'),
  "xai-hair-clothes-micro-braid-accents-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-micro-braid-accents-card.png'),
  "xai-hair-clothes-mint-green-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-mint-green-card.png'),
  "xai-hair-clothes-mint-satin-pajama-shirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-mint-satin-pajama-shirt-card.png'),
  "xai-hair-clothes-money-piece-waves-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-money-piece-waves-card.png'),
  "xai-hair-clothes-natural-curl-cloud-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-natural-curl-cloud-card.png'),
  "xai-hair-clothes-neon-streak-layers-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-neon-streak-layers-card.png'),
  "xai-hair-clothes-old-hollywood-waves-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-old-hollywood-waves-card.png'),
  "xai-hair-clothes-ombre-long-waves-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-ombre-long-waves-card.png'),
  "xai-hair-clothes-oversized-grey-hoodie-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-oversized-grey-hoodie-card.png'),
  "xai-hair-clothes-pastel-pink-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-pastel-pink-card.png'),
  "xai-hair-clothes-pearl-pin-waves-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-pearl-pin-waves-card.png'),
  "xai-hair-clothes-pink-ballet-wrap-top-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-pink-ballet-wrap-top-card.png'),
  "xai-hair-clothes-pink-cardigan-crop-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-pink-cardigan-crop-card.png'),
  "xai-hair-clothes-pink-cheer-costume-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-pink-cheer-costume-card.png'),
  "xai-hair-clothes-pink-micro-mini-skirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-pink-micro-mini-skirt-card.png'),
  "xai-hair-clothes-pink-ribbed-tank-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-pink-ribbed-tank-card.png'),
  "xai-hair-clothes-pink-ruffle-mini-skirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-pink-ruffle-mini-skirt-card.png'),
  "xai-hair-clothes-pink-velour-track-pants-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-pink-velour-track-pants-card.png'),
  "xai-hair-clothes-pink-yoga-shorts-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-pink-yoga-shorts-card.png'),
  "xai-hair-clothes-platinum-blonde-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-platinum-blonde-card.png'),
  "xai-hair-clothes-raven-purple-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-raven-purple-card.png'),
  "xai-hair-clothes-red-corset-top-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-red-corset-top-card.png'),
  "xai-hair-clothes-red-plaid-corset-cami-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-red-plaid-corset-cami-card.png'),
  "xai-hair-clothes-red-plaid-pleated-skirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-red-plaid-pleated-skirt-card.png'),
  "xai-hair-clothes-red-satin-boxer-shorts-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-red-satin-boxer-shorts-card.png'),
  "xai-hair-clothes-retro-beehive-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-retro-beehive-card.png'),
  "xai-hair-clothes-retro-victory-rolls-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-retro-victory-rolls-card.png'),
  "xai-hair-clothes-ribbon-pigtails-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-ribbon-pigtails-card.png'),
  "xai-hair-clothes-romantic-updo-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-romantic-updo-card.png'),
  "xai-hair-clothes-rose-gold-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-rose-gold-card.png'),
  "xai-hair-clothes-sailor-costume-top-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-sailor-costume-top-card.png'),
  "xai-hair-clothes-scarf-wrap-updo-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-scarf-wrap-updo-card.png'),
  "xai-hair-clothes-schoolgirl-white-blouse-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-schoolgirl-white-blouse-card.png'),
  "xai-hair-clothes-shaggy-wolf-cut-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-shaggy-wolf-cut-card.png'),
  "xai-hair-clothes-short-curly-pixie-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-short-curly-pixie-card.png'),
  "xai-hair-clothes-short-pixie-sweep-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-short-pixie-sweep-card.png'),
  "xai-hair-clothes-side-braid-ribbon-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-side-braid-ribbon-card.png'),
  "xai-hair-clothes-side-french-braid-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-side-french-braid-card.png'),
  "xai-hair-clothes-side-part-blowout-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-side-part-blowout-card.png'),
  "xai-hair-clothes-side-shaved-undercut-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-side-shaved-undercut-card.png'),
  "xai-hair-clothes-silk-press-flip-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-silk-press-flip-card.png'),
  "xai-hair-clothes-silver-fox-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-silver-fox-card.png'),
  "xai-hair-clothes-silver-sequin-mini-skirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-silver-sequin-mini-skirt-card.png'),
  "xai-hair-clothes-silver-sequin-tube-top-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-silver-sequin-tube-top-card.png'),
  "xai-hair-clothes-sleek-low-bun-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-sleek-low-bun-card.png'),
  "xai-hair-clothes-sleek-middle-part-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-sleek-middle-part-card.png'),
  "xai-hair-clothes-sleek-top-knot-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-sleek-top-knot-card.png'),
  "xai-hair-clothes-sleepy-bedhead-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-sleepy-bedhead-card.png'),
  "xai-hair-clothes-soft-afro-puffs-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-soft-afro-puffs-card.png'),
  "xai-hair-clothes-soft-corkscrew-curls-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-soft-corkscrew-curls-card.png'),
  "xai-hair-clothes-soft-mullet-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-soft-mullet-card.png'),
  "xai-hair-clothes-soft-side-swept-waves-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-soft-side-swept-waves-card.png'),
  "xai-hair-clothes-space-buns-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-space-buns-card.png'),
  "xai-hair-clothes-spiky-y2k-bun-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-spiky-y2k-bun-card.png'),
  "xai-hair-clothes-split-dye-bob-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-split-dye-bob-card.png'),
  "xai-hair-clothes-star-clip-straight-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-star-clip-straight-card.png'),
  "xai-hair-clothes-strawberry-blonde-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-strawberry-blonde-card.png'),
  "xai-hair-clothes-sunset-orange-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair-colors/xai-hair-clothes-sunset-orange-card.png'),
  "xai-hair-clothes-tiny-front-braids-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-tiny-front-braids-card.png'),
  "xai-hair-clothes-waterfall-braid-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-waterfall-braid-card.png'),
  "xai-hair-clothes-wavy-lob-bangs-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-wavy-lob-bangs-card.png'),
  "xai-hair-clothes-wet-look-slickback-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/hair/xai-hair-clothes-wet-look-slickback-card.png'),
  "xai-hair-clothes-white-baby-tee-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-white-baby-tee-card.png'),
  "xai-hair-clothes-white-button-up-tie-front-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-white-button-up-tie-front-card.png'),
  "xai-hair-clothes-white-pajama-shorts-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-white-pajama-shorts-card.png'),
  "xai-hair-clothes-white-tennis-polo-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-white-tennis-polo-card.png'),
  "xai-hair-clothes-white-tennis-skirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-white-tennis-skirt-card.png'),
  "xai-hair-clothes-witchy-velvet-corset-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/outfits/xai-hair-clothes-witchy-velvet-corset-card.png'),
  "xai-hair-clothes-y2k-cargo-mini-skirt-card": require('./assets/generated/grok/item-cards/hair-clothes-expansion/pants/xai-hair-clothes-y2k-cargo-mini-skirt-card.png'),
  'accessory-rose-reading-glasses': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/accessory-rose-reading-glasses.png') as ImageSourcePropType,
  'blouse-blue-oxford': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/blouse-blue-oxford.png') as ImageSourcePropType,
  'blouse-white-poplin-button': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/blouse-white-poplin-button.png') as ImageSourcePropType,
  'cami-black-lace-trim': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/cami-black-lace-trim.png') as ImageSourcePropType,
  'cardigan-brown-grandpa': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/cardigan-brown-grandpa.png') as ImageSourcePropType,
  'costume-catwoman-full-suit': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/costume-catwoman-full-suit.png') as ImageSourcePropType,
  'dress-black-business-midi': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/dress-black-business-midi.png') as ImageSourcePropType,
  'dress-summer-floral-sundress': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/dress-summer-floral-sundress.png') as ImageSourcePropType,
  'hat-baseball-cap-navy': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/hats-accessories/hat-baseball-cap-navy.png') as ImageSourcePropType,
  'hat-black-beanie': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/hats-accessories/hat-black-beanie.png') as ImageSourcePropType,
  'hat-black-beret': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/hats-accessories/hat-black-beret.png') as ImageSourcePropType,
  'hat-brown-cowboy': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/hats-accessories/hat-brown-cowboy.png') as ImageSourcePropType,
  'hat-cream-bucket': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/hats-accessories/hat-cream-bucket.png') as ImageSourcePropType,
  'hat-dad-cap-pink': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/hats-accessories/hat-dad-cap-pink.png') as ImageSourcePropType,
  'hat-straw-sunhat': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/hats-accessories/hat-straw-sunhat.png') as ImageSourcePropType,
  'hat-tennis-visor-white': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/hats-accessories/hat-tennis-visor-white.png') as ImageSourcePropType,
  'hoodie-black-zip': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/hoodie-black-zip.png') as ImageSourcePropType,
  'hoodie-gray-oversized': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/hoodie-gray-oversized.png') as ImageSourcePropType,
  'hoodie-pink-cropped': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/hoodie-pink-cropped.png') as ImageSourcePropType,
  'jacket-black-leather-moto': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/jacket-black-leather-moto.png') as ImageSourcePropType,
  'jacket-black-puffer': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/jacket-black-puffer.png') as ImageSourcePropType,
  'jacket-green-raincoat': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/jacket-green-raincoat.png') as ImageSourcePropType,
  'jacket-light-wash-denim': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/jacket-light-wash-denim.png') as ImageSourcePropType,
  'jacket-navy-blazer': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/jacket-navy-blazer.png') as ImageSourcePropType,
  'jacket-plaid-flannel': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/jacket-plaid-flannel.png') as ImageSourcePropType,
  'jacket-tan-trench': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/jacket-tan-trench.png') as ImageSourcePropType,
  'jacket-wool-shacket-cream': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/jacket-wool-shacket-cream.png') as ImageSourcePropType,
  'jersey-honolulu-81-peek': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/jersey-honolulu-81-peek.png') as ImageSourcePropType,
  'jewelry-anklet-butterfly': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/jewelry-anklet-butterfly.png') as ImageSourcePropType,
  'jewelry-body-pearl-drape': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/jewelry-body-pearl-drape.png') as ImageSourcePropType,
  'jewelry-gold-nameplate-necklace': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/jewelry-gold-nameplate-necklace.png') as ImageSourcePropType,
  'jewelry-pearl-drop-earrings': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/jewelry-pearl-drop-earrings.png') as ImageSourcePropType,
  'jewelry-pink-heart-choker': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/jewelry-pink-heart-choker.png') as ImageSourcePropType,
  'jewelry-red-ribbon-collar': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/jewelry-red-ribbon-collar.png') as ImageSourcePropType,
  'jewelry-rhinestone-hoops': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/jewelry-rhinestone-hoops.png') as ImageSourcePropType,
  'jewelry-silver-belly-chain': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/jewelry-silver-belly-chain.png') as ImageSourcePropType,
  'jewelry-stackable-rings': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/jewelry-stackable-rings.png') as ImageSourcePropType,
  'jewelry-tennis-bracelet': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/jewelry-tennis-bracelet.png') as ImageSourcePropType,
  'leather-moto-band-jacket': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/leather-moto-band-jacket.png') as ImageSourcePropType,
  'leather-noir-bra': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bra/leather-noir-bra.png') as ImageSourcePropType,
  'leather-noir-choker': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/leather-noir-choker.png') as ImageSourcePropType,
  'leather-noir-head-mask': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/leather-noir-head-mask.png') as ImageSourcePropType,
  'leather-noir-laceup-pants': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/leather-noir-laceup-pants.png') as ImageSourcePropType,
  'leather-noir-tassel-prop': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/leather-noir-tassel-prop.png') as ImageSourcePropType,
  'leather-noir-thong': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/leather-noir-thong.png') as ImageSourcePropType,
  'lingerie-kit-baby-blue-bow': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/lingerie-kit-baby-blue-bow.png') as ImageSourcePropType,
  'lingerie-kit-black-velvet-noir': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/lingerie-kit-black-velvet-noir.png') as ImageSourcePropType,
  'lingerie-kit-champagne-bridal': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/lingerie-kit-champagne-bridal.png') as ImageSourcePropType,
  'lingerie-kit-gray-cotton-lounge': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/lingerie-kit-gray-cotton-lounge.png') as ImageSourcePropType,
  'lingerie-kit-lilac-lace': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/lingerie-kit-lilac-lace.png') as ImageSourcePropType,
  'lingerie-kit-mint-garden': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/lingerie-kit-mint-garden.png') as ImageSourcePropType,
  'lingerie-kit-pastel-sugar': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/lingerie-kit-pastel-sugar.png') as ImageSourcePropType,
  'lingerie-kit-purple-pinstripe': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/lingerie-kit-purple-pinstripe.png') as ImageSourcePropType,
  'lingerie-kit-red-satin-valentine': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/lingerie-kit-red-satin-valentine.png') as ImageSourcePropType,
  'lingerie-kit-white-eyelet-cotton': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/lingerie-kit-white-eyelet-cotton.png') as ImageSourcePropType,
  'pants-baggy-light-jeans': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-baggy-light-jeans.png') as ImageSourcePropType,
  'pants-bike-shorts-black': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-bike-shorts-black.png') as ImageSourcePropType,
  'pants-black-flare-leggings': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-black-flare-leggings.png') as ImageSourcePropType,
  'pants-black-joggers': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-black-joggers.png') as ImageSourcePropType,
  'pants-black-running-shorts': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-black-running-shorts.png') as ImageSourcePropType,
  'pants-black-skinny-jeans': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-black-skinny-jeans.png') as ImageSourcePropType,
  'pants-black-wide-leg-trousers': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-black-wide-leg-trousers.png') as ImageSourcePropType,
  'pants-burgundy-velour-shorts': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-burgundy-velour-shorts.png') as ImageSourcePropType,
  'pants-cargo-olive': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-cargo-olive.png') as ImageSourcePropType,
  'pants-cream-knit-flare': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-cream-knit-flare.png') as ImageSourcePropType,
  'pants-dark-wash-skinny-jeans': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-dark-wash-skinny-jeans.png') as ImageSourcePropType,
  'pants-denim-cutoff-shorts': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-denim-cutoff-shorts.png') as ImageSourcePropType,
  'pants-gray-sweat-shorts': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-gray-sweat-shorts.png') as ImageSourcePropType,
  'pants-gray-sweatpants': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-gray-sweatpants.png') as ImageSourcePropType,
  'pants-high-rise-straight-jeans': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-high-rise-straight-jeans.png') as ImageSourcePropType,
  'pants-khaki-chinos': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-khaki-chinos.png') as ImageSourcePropType,
  'pants-khaki-paperbag-shorts': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-khaki-paperbag-shorts.png') as ImageSourcePropType,
  'pants-leopard-lounge-shorts': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-leopard-lounge-shorts.png') as ImageSourcePropType,
  'pants-linen-beach-pants': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-linen-beach-pants.png') as ImageSourcePropType,
  'pants-low-rise-bootcut-jeans': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-low-rise-bootcut-jeans.png') as ImageSourcePropType,
  'pants-pink-booty-shorts': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-pink-booty-shorts.png') as ImageSourcePropType,
  'pants-plaid-pajama-pants': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-plaid-pajama-pants.png') as ImageSourcePropType,
  'pants-ripped-boyfriend-jeans': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-ripped-boyfriend-jeans.png') as ImageSourcePropType,
  'pants-satin-cargo-parachute': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-satin-cargo-parachute.png') as ImageSourcePropType,
  'pants-skirt-black-leggings': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-skirt-black-leggings.png') as ImageSourcePropType,
  'pants-skirt-denim-leggings': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-skirt-denim-leggings.png') as ImageSourcePropType,
  'pants-skirt-floral-bike-shorts': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-skirt-floral-bike-shorts.png') as ImageSourcePropType,
  'pants-skirt-plaid-leggings': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-skirt-plaid-leggings.png') as ImageSourcePropType,
  'pants-white-denim-shorts': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-white-denim-shorts.png') as ImageSourcePropType,
  'pants-white-wide-leg-jeans': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/pants-white-wide-leg-jeans.png') as ImageSourcePropType,
  'panty-baby-pink-hipster': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-baby-pink-hipster.png') as ImageSourcePropType,
  'panty-butter-yellow-cheeky': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-butter-yellow-cheeky.png') as ImageSourcePropType,
  'panty-charcoal-cotton-hipster': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-charcoal-cotton-hipster.png') as ImageSourcePropType,
  'panty-gray-cotton-bikini': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-gray-cotton-bikini.png') as ImageSourcePropType,
  'panty-gray-cotton-brief': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-gray-cotton-brief.png') as ImageSourcePropType,
  'panty-gray-pointelle-cheeky': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-gray-pointelle-cheeky.png') as ImageSourcePropType,
  'panty-lavender-pinstripe-cheeky': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-lavender-pinstripe-cheeky.png') as ImageSourcePropType,
  'panty-light-gray-cotton-thong': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-light-gray-cotton-thong.png') as ImageSourcePropType,
  'panty-lilac-cloud-boyshort': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-lilac-cloud-boyshort.png') as ImageSourcePropType,
  'panty-pastel-blue-bikini': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-pastel-blue-bikini.png') as ImageSourcePropType,
  'panty-pastel-mint-thong': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-pastel-mint-thong.png') as ImageSourcePropType,
  'panty-pastel-rainbow-string': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-pastel-rainbow-string.png') as ImageSourcePropType,
  'panty-peach-sorbet-tanga': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-peach-sorbet-tanga.png') as ImageSourcePropType,
  'panty-purple-white-pinstripe-bikini': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-purple-white-pinstripe-bikini.png') as ImageSourcePropType,
  'panty-purple-white-pinstripe-thong': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-purple-white-pinstripe-thong.png') as ImageSourcePropType,
  'panty-white-purple-ribbed-tanga': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/panty/panty-white-purple-ribbed-tanga.png') as ImageSourcePropType,
  'shoes-birkenstock-sandals': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-birkenstock-sandals.png') as ImageSourcePropType,
  'shoes-black-ankle-boots': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-black-ankle-boots.png') as ImageSourcePropType,
  'shoes-black-combat-boots': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-black-combat-boots.png') as ImageSourcePropType,
  'shoes-black-converse-style': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-black-converse-style.png') as ImageSourcePropType,
  'shoes-black-knee-boots': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-black-knee-boots.png') as ImageSourcePropType,
  'shoes-black-loafers': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-black-loafers.png') as ImageSourcePropType,
  'shoes-black-strappy-sandals': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-black-strappy-sandals.png') as ImageSourcePropType,
  'shoes-brown-cowboy-boots': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-brown-cowboy-boots.png') as ImageSourcePropType,
  'shoes-brown-leather-loafers': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-brown-leather-loafers.png') as ImageSourcePropType,
  'shoes-clear-vinyl-heels': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-clear-vinyl-heels.png') as ImageSourcePropType,
  'shoes-fuzzy-pink-slippers': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-fuzzy-pink-slippers.png') as ImageSourcePropType,
  'shoes-green-hiking-boots': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-green-hiking-boots.png') as ImageSourcePropType,
  'shoes-pink-crocs': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-pink-crocs.png') as ImageSourcePropType,
  'shoes-pink-platform-sneakers': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-pink-platform-sneakers.png') as ImageSourcePropType,
  'shoes-rain-boots-yellow': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-rain-boots-yellow.png') as ImageSourcePropType,
  'shoes-red-canvas-high-tops': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-red-canvas-high-tops.png') as ImageSourcePropType,
  'shoes-rubber-flip-flops': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-rubber-flip-flops.png') as ImageSourcePropType,
  'shoes-running-sneakers': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-running-sneakers.png') as ImageSourcePropType,
  'shoes-silver-ballet-flats': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-silver-ballet-flats.png') as ImageSourcePropType,
  'shoes-tan-heeled-mules': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-tan-heeled-mules.png') as ImageSourcePropType,
  'shoes-ugg-mini-boots': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-ugg-mini-boots.png') as ImageSourcePropType,
  'shoes-white-air-sneakers': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-white-air-sneakers.png') as ImageSourcePropType,
  'shoes-white-chunky-dad-sneakers': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-white-chunky-dad-sneakers.png') as ImageSourcePropType,
  'shoes-white-cowboy-boots': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-white-cowboy-boots.png') as ImageSourcePropType,
  'shoes-white-platform-heels': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/shoes-white-platform-heels.png') as ImageSourcePropType,
  'skirt-black-leather-mini': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-black-leather-mini.png') as ImageSourcePropType,
  'skirt-black-pencil-secretary': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-black-pencil-secretary.png') as ImageSourcePropType,
  'skirt-black-pleated-uniform': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-black-pleated-uniform.png') as ImageSourcePropType,
  'skirt-denim-buckle-mini': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-denim-buckle-mini.png') as ImageSourcePropType,
  'skirt-denim-pleated': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-denim-pleated.png') as ImageSourcePropType,
  'skirt-floral-wrap': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-floral-wrap.png') as ImageSourcePropType,
  'skirt-lavender-tennis': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-lavender-tennis.png') as ImageSourcePropType,
  'skirt-leopard-micro': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-leopard-micro.png') as ImageSourcePropType,
  'skirt-pink-gingham-mini': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-pink-gingham-mini.png') as ImageSourcePropType,
  'skirt-pink-satin-micro': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-pink-satin-micro.png') as ImageSourcePropType,
  'skirt-plaid-school-mini': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-plaid-school-mini.png') as ImageSourcePropType,
  'skirt-polka-dot-midi': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-polka-dot-midi.png') as ImageSourcePropType,
  'skirt-rainbow-tutu-thong-peek': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-rainbow-tutu-thong-peek.png') as ImageSourcePropType,
  'skirt-satin-slip-champagne': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-satin-slip-champagne.png') as ImageSourcePropType,
  'skirt-zebra-mini': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/skirt-zebra-mini.png') as ImageSourcePropType,
  'sundress-blue-floral-wrap': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sundress-blue-floral-wrap.png') as ImageSourcePropType,
  'sundress-lemon-eyelet': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sundress-lemon-eyelet.png') as ImageSourcePropType,
  'sundress-pink-gingham-picnic': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sundress-pink-gingham-picnic.png') as ImageSourcePropType,
  'sundress-tropical-hibiscus': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sundress-tropical-hibiscus.png') as ImageSourcePropType,
  'sundress-white-cotton-eyelet': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sundress-white-cotton-eyelet.png') as ImageSourcePropType,
  'sweater-black-mock-neck': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sweater-black-mock-neck.png') as ImageSourcePropType,
  'sweater-cream-cable-knit': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sweater-cream-cable-knit.png') as ImageSourcePropType,
  'sweater-green-cropped-cardigan': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sweater-green-cropped-cardigan.png') as ImageSourcePropType,
  'sweater-pink-fuzzy-vneck': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sweater-pink-fuzzy-vneck.png') as ImageSourcePropType,
  'sweater-red-holiday': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sweater-red-holiday.png') as ImageSourcePropType,
  'sweatshirt-black-cropped-crew': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sweatshirt-black-cropped-crew.png') as ImageSourcePropType,
  'sweatshirt-varsity-crewneck': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sweatshirt-varsity-crewneck.png') as ImageSourcePropType,
  'tank-black-square-neck': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/tank-black-square-neck.png') as ImageSourcePropType,
  'tank-green-yoga-crop': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/tank-green-yoga-crop.png') as ImageSourcePropType,
  'tank-heather-racerback': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/tank-heather-racerback.png') as ImageSourcePropType,
  'tank-red-baby-rib': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/tank-red-baby-rib.png') as ImageSourcePropType,
  'tank-white-ribbed': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/tank-white-ribbed.png') as ImageSourcePropType,
  'tee-black-baby-crop': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/tee-black-baby-crop.png') as ImageSourcePropType,
  'tee-graphic-band-oversized': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/tee-graphic-band-oversized.png') as ImageSourcePropType,
  'tee-gray-pocket-crew': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/tee-gray-pocket-crew.png') as ImageSourcePropType,
  'tee-navy-vneck-soft': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/tee-navy-vneck-soft.png') as ImageSourcePropType,
  'tee-pink-boxy-crop': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/tee-pink-boxy-crop.png') as ImageSourcePropType,
  'tee-white-fitted-crew': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/tee-white-fitted-crew.png') as ImageSourcePropType,
  'tee-white-oversized-gym': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/tee-white-oversized-gym.png') as ImageSourcePropType,
  'top-athletic-cropped-zip': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-athletic-cropped-zip.png') as ImageSourcePropType,
  'top-baby-blue-cami': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-baby-blue-cami.png') as ImageSourcePropType,
  'top-black-bodysuit-long-sleeve': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-black-bodysuit-long-sleeve.png') as ImageSourcePropType,
  'top-black-halter-knit': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-black-halter-knit.png') as ImageSourcePropType,
  'top-black-satin-bow-blouse': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-black-satin-bow-blouse.png') as ImageSourcePropType,
  'top-cropped-white-henley': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-cropped-white-henley.png') as ImageSourcePropType,
  'top-lace-white-button-cardi': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-lace-white-button-cardi.png') as ImageSourcePropType,
  'top-long-sleeve-striped': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-long-sleeve-striped.png') as ImageSourcePropType,
  'top-pink-off-shoulder-knit': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-pink-off-shoulder-knit.png') as ImageSourcePropType,
  'top-red-crop-tank': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-red-crop-tank.png') as ImageSourcePropType,
  'top-satin-cami-champagne': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-satin-cami-champagne.png') as ImageSourcePropType,
  'top-striped-baby-tee': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-striped-baby-tee.png') as ImageSourcePropType,
  'top-thermal-waffle-cream': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/top-thermal-waffle-cream.png') as ImageSourcePropType,
  'uniform-flight-attendant-set': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/uniform-flight-attendant-set.png') as ImageSourcePropType,
  'uniform-pink-cheer-top': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/uniform-pink-cheer-top.png') as ImageSourcePropType,
  'uniform-white-nurse-dress': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/uniform-white-nurse-dress.png') as ImageSourcePropType,
  'makeup-black-wing-liner': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-black-wing-liner.png') as ImageSourcePropType,
  'makeup-bronze-beach-glow': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-bronze-beach-glow.png') as ImageSourcePropType,
  'makeup-brown-latte-glam': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-brown-latte-glam.png') as ImageSourcePropType,
  'makeup-dewy-clean-girl': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-dewy-clean-girl.png') as ImageSourcePropType,
  'makeup-doll-pink-blush': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-doll-pink-blush.png') as ImageSourcePropType,
  'makeup-glitter-pop': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-glitter-pop.png') as ImageSourcePropType,
  'makeup-heart-stamp-cheek': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-heart-stamp-cheek.png') as ImageSourcePropType,
  'makeup-lilac-shimmer-gloss': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-lilac-shimmer-gloss.png') as ImageSourcePropType,
  'makeup-midnight-plum-lip': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-midnight-plum-lip.png') as ImageSourcePropType,
  'makeup-no-makeup-glow': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-no-makeup-glow.png') as ImageSourcePropType,
  'makeup-peach-soft-glam': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-peach-soft-glam.png') as ImageSourcePropType,
  'makeup-red-lip-classic': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-red-lip-classic.png') as ImageSourcePropType,
  'makeup-rose-date-night': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-rose-date-night.png') as ImageSourcePropType,
  'makeup-silver-club-liner': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-silver-club-liner.png') as ImageSourcePropType,
  'makeup-smoky-night-out': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-smoky-night-out.png') as ImageSourcePropType,
  'makeup-white-inner-corner': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/makeup/makeup-white-inner-corner.png') as ImageSourcePropType,
  'nails-black-almond-long': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/nails/nails-black-almond-long.png') as ImageSourcePropType,
  'nails-black-cherry': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/nails/nails-black-cherry.png') as ImageSourcePropType,
  'nails-black-french-coffin': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/nails/nails-black-french-coffin.png') as ImageSourcePropType,
  'nails-black-gloss-short': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/nails/nails-black-gloss-short.png') as ImageSourcePropType,
  'nails-black-rhinestone': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/nails/nails-black-rhinestone.png') as ImageSourcePropType,
  'nails-black-stiletto-xl': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/nails/nails-black-stiletto-xl.png') as ImageSourcePropType,
  'nails-french-almond': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/nails/nails-french-almond.png') as ImageSourcePropType,
  'nails-lavender-chrome': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/nails/nails-lavender-chrome.png') as ImageSourcePropType,
  'nails-pastel-star-art': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/nails/nails-pastel-star-art.png') as ImageSourcePropType,
  'nails-red-stiletto': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/nails/nails-red-stiletto.png') as ImageSourcePropType,
  'nails-short-pink-gloss': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/nails/nails-short-pink-gloss.png') as ImageSourcePropType,
  'nails-white-square': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/nails/nails-white-square.png') as ImageSourcePropType,
  'sleep-accessory-lace-sleep-mask': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/sleep-accessory-lace-sleep-mask.png') as ImageSourcePropType,
  'sleep-accessory-pink-silk-mask': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/sleep-accessory-pink-silk-mask.png') as ImageSourcePropType,
  'sleep-accessory-plush-headband': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/sleep-accessory-plush-headband.png') as ImageSourcePropType,
  'sleep-accessory-satin-bonnet': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/accessories/sleep-accessory-satin-bonnet.png') as ImageSourcePropType,
  'sleep-hoodie-oversized-blush': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sleep-hoodie-oversized-blush.png') as ImageSourcePropType,
  'sleep-hosiery-bedtime-socks': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/hosiery/sleep-hosiery-bedtime-socks.png') as ImageSourcePropType,
  'sleep-nightgown-pink-cloud': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sleep-nightgown-pink-cloud.png') as ImageSourcePropType,
  'sleep-pants-blue-stripe': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/sleep-pants-blue-stripe.png') as ImageSourcePropType,
  'sleep-pants-heart-print': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/sleep-pants-heart-print.png') as ImageSourcePropType,
  'sleep-pants-lavender-modal': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/sleep-pants-lavender-modal.png') as ImageSourcePropType,
  'sleep-pants-pink-satin': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/sleep-pants-pink-satin.png') as ImageSourcePropType,
  'sleep-pants-plaid-flannel': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/sleep-pants-plaid-flannel.png') as ImageSourcePropType,
  'sleep-robe-black-satin-kimono': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sleep-robe-black-satin-kimono.png') as ImageSourcePropType,
  'sleep-robe-cream-waffle': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sleep-robe-cream-waffle.png') as ImageSourcePropType,
  'sleep-robe-pink-fuzzy': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sleep-robe-pink-fuzzy.png') as ImageSourcePropType,
  'sleep-shirt-blue-striped-button': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sleep-shirt-blue-striped-button.png') as ImageSourcePropType,
  'sleep-shirt-lavender-cami': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sleep-shirt-lavender-cami.png') as ImageSourcePropType,
  'sleep-shirt-oversized-white-tee': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sleep-shirt-oversized-white-tee.png') as ImageSourcePropType,
  'sleep-shirt-pink-satin-button': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sleep-shirt-pink-satin-button.png') as ImageSourcePropType,
  'sleep-shirt-waffle-cream-henley': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/clothes/sleep-shirt-waffle-cream-henley.png') as ImageSourcePropType,
  'sleep-shoes-bunny-slippers': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/sleep-shoes-bunny-slippers.png') as ImageSourcePropType,
  'sleep-shoes-lavender-cloud-slippers': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/sleep-shoes-lavender-cloud-slippers.png') as ImageSourcePropType,
  'sleep-shoes-satin-bedroom-slides': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/sleep-shoes-satin-bedroom-slides.png') as ImageSourcePropType,
  'sleep-shoes-shearling-scuffs': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/shoes/sleep-shoes-shearling-scuffs.png') as ImageSourcePropType,
  'sleep-shorts-black-satin': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/sleep-shorts-black-satin.png') as ImageSourcePropType,
  'sleep-shorts-cloud-boxer': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/sleep-shorts-cloud-boxer.png') as ImageSourcePropType,
  'sleep-shorts-gray-cotton': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/sleep-shorts-gray-cotton.png') as ImageSourcePropType,
  'sleep-shorts-pink-ribbed': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/sleep-shorts-pink-ribbed.png') as ImageSourcePropType,
  'sleep-shorts-plaid-flannel': require('./assets/generated/grok/item-cards/missing-clothing-2026-05-10/bottoms/sleep-shorts-plaid-flannel.png') as ImageSourcePropType,
  // <codex-catalog-expansion-2026-05-10-art>
  "bra-cloudwalk-light-demi": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/bra-cloudwalk-light-demi.png") as ImageSourcePropType,
  "panty-cloudwalk-light-cheeky": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/panty-cloudwalk-light-cheeky.png") as ImageSourcePropType,
  "bra-champagne-halo-balconette": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/bra-champagne-halo-balconette.png") as ImageSourcePropType,
  "panty-champagne-halo-tanga": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/panty-champagne-halo-tanga.png") as ImageSourcePropType,
  "bra-peacock-plume-bustier": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/bra-peacock-plume-bustier.png") as ImageSourcePropType,
  "panty-peacock-plume-thong": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/panty-peacock-plume-thong.png") as ImageSourcePropType,
  "bra-candy-stripe-demi": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/bra-candy-stripe-demi.png") as ImageSourcePropType,
  "panty-candy-stripe-v-string": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/panty-candy-stripe-v-string.png") as ImageSourcePropType,
  "bra-midnight-wing-longline": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/bra-midnight-wing-longline.png") as ImageSourcePropType,
  "panty-midnight-wing-bikini": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/panty-midnight-wing-bikini.png") as ImageSourcePropType,
  "bra-orchid-lace-triangle": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/bra-orchid-lace-triangle.png") as ImageSourcePropType,
  "panty-orchid-lace-string": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/panty-orchid-lace-string.png") as ImageSourcePropType,
  "bra-snowlight-sequin-demi": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/bra-snowlight-sequin-demi.png") as ImageSourcePropType,
  "panty-snowlight-sequin-boyshort": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/panty-snowlight-sequin-boyshort.png") as ImageSourcePropType,
  "lingerie-kit-velvet-curtain-angel": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/lingerie-kit-velvet-curtain-angel.png") as ImageSourcePropType,
  "lingerie-kit-champagne-runway": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/boudoir/lingerie-kit-champagne-runway.png") as ImageSourcePropType,
  "tee-ivory-baby-rib": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-clothes/tee-ivory-baby-rib.png") as ImageSourcePropType,
  "tee-pastel-butterfly-graphic": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-clothes/tee-pastel-butterfly-graphic.png") as ImageSourcePropType,
  "tee-blue-varsity-ringer": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-clothes/tee-blue-varsity-ringer.png") as ImageSourcePropType,
  "tee-black-cropped-logo": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-clothes/tee-black-cropped-logo.png") as ImageSourcePropType,
  "top-white-eyelet-cami": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-clothes/top-white-eyelet-cami.png") as ImageSourcePropType,
  "top-coral-smocked-tube": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-clothes/top-coral-smocked-tube.png") as ImageSourcePropType,
  "top-green-floral-babydoll": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-clothes/top-green-floral-babydoll.png") as ImageSourcePropType,
  "top-gray-thermal-long-sleeve": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-clothes/top-gray-thermal-long-sleeve.png") as ImageSourcePropType,
  "hoodie-navy-zip-fleece": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-clothes/hoodie-navy-zip-fleece.png") as ImageSourcePropType,
  "hoodie-pink-cropped-pullover": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-clothes/hoodie-pink-cropped-pullover.png") as ImageSourcePropType,
  "sweater-lilac-open-cardigan": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-clothes/sweater-lilac-open-cardigan.png") as ImageSourcePropType,
  "sweater-cream-quarter-zip": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-clothes/sweater-cream-quarter-zip.png") as ImageSourcePropType,
  "jeans-light-wash-bootcut": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-bottoms/jeans-light-wash-bootcut.png") as ImageSourcePropType,
  "jeans-dark-skinny": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-bottoms/jeans-dark-skinny.png") as ImageSourcePropType,
  "pants-khaki-wide-leg-chino": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-bottoms/pants-khaki-wide-leg-chino.png") as ImageSourcePropType,
  "pants-olive-cargo-pocket": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-bottoms/pants-olive-cargo-pocket.png") as ImageSourcePropType,
  "shorts-denim-cutoff-light": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-bottoms/shorts-denim-cutoff-light.png") as ImageSourcePropType,
  "shorts-pink-sweat": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-bottoms/shorts-pink-sweat.png") as ImageSourcePropType,
  "skirt-cream-cargo-mini": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-bottoms/skirt-cream-cargo-mini.png") as ImageSourcePropType,
  "leggings-black-flare-yoga": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-bottoms/leggings-black-flare-yoga.png") as ImageSourcePropType,
  "shoes-white-slip-on-canvas": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-shoes/shoes-white-slip-on-canvas.png") as ImageSourcePropType,
  "shoes-brown-ankle-boots": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-shoes/shoes-brown-ankle-boots.png") as ImageSourcePropType,
  "shoes-silver-party-heels": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-shoes/shoes-silver-party-heels.png") as ImageSourcePropType,
  "shoes-pink-platform-flipflops": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/mall-shoes/shoes-pink-platform-flipflops.png") as ImageSourcePropType,
  "socks-white-lace-crew": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/socks/socks-white-lace-crew.png") as ImageSourcePropType,
  "socks-gray-varsity-stripe": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/socks/socks-gray-varsity-stripe.png") as ImageSourcePropType,
  "socks-pastel-check-anklet": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/socks/socks-pastel-check-anklet.png") as ImageSourcePropType,
  "socks-black-star-mesh": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/socks/socks-black-star-mesh.png") as ImageSourcePropType,
  "socks-pumpkin-crew": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/socks/socks-pumpkin-crew.png") as ImageSourcePropType,
  "socks-candy-corn-knee": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/socks/socks-candy-corn-knee.png") as ImageSourcePropType,
  "socks-lavender-ribbed-thigh": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/socks/socks-lavender-ribbed-thigh.png") as ImageSourcePropType,
  "socks-blue-cloud-crew": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/socks/socks-blue-cloud-crew.png") as ImageSourcePropType,
  "tights-spiderweb-sheer": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/socks/tights-spiderweb-sheer.png") as ImageSourcePropType,
  "tights-pink-heart-fishnet": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/socks/tights-pink-heart-fishnet.png") as ImageSourcePropType,
  "costume-glitter-witch-dress": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/costume-glitter-witch-dress.png") as ImageSourcePropType,
  "costume-pumpkin-spice-romper": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/costume-pumpkin-spice-romper.png") as ImageSourcePropType,
  "costume-vampire-velvet-cape": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/costume-vampire-velvet-cape.png") as ImageSourcePropType,
  "costume-black-cat-velvet-set": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/costume-black-cat-velvet-set.png") as ImageSourcePropType,
  "costume-space-cadet-silver": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/costume-space-cadet-silver.png") as ImageSourcePropType,
  "costume-pirate-corset-dress": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/costume-pirate-corset-dress.png") as ImageSourcePropType,
  "costume-fairy-moonlit-tutu": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/costume-fairy-moonlit-tutu.png") as ImageSourcePropType,
  "costume-retro-devil-red": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/costume-retro-devil-red.png") as ImageSourcePropType,
  "costume-skeleton-bodysuit": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/costume-skeleton-bodysuit.png") as ImageSourcePropType,
  "costume-cowgirl-glitter": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/costume-cowgirl-glitter.png") as ImageSourcePropType,
  "accessory-witch-hat-velvet": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/accessory-witch-hat-velvet.png") as ImageSourcePropType,
  "accessory-bat-wing-choker": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/accessory-bat-wing-choker.png") as ImageSourcePropType,
  "shoes-black-witch-boots": require("./assets/generated/grok/item-cards/catalog-expansion-2026-05-10/halloween/shoes-black-witch-boots.png") as ImageSourcePropType,
  // </codex-catalog-expansion-2026-05-10-art>
  // <codex-sports-cotton-drop-2026-05-11-art>
  "bra-sport-white-ribbed": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-sport-white-ribbed.png") as ImageSourcePropType,
  "bra-sport-heather-gray-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-sport-heather-gray-jersey.png") as ImageSourcePropType,
  "bra-sport-black-racerback": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-sport-black-racerback.png") as ImageSourcePropType,
  "bra-sport-blush-seamless": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-sport-blush-seamless.png") as ImageSourcePropType,
  "bra-sport-sage-ribbed": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-sport-sage-ribbed.png") as ImageSourcePropType,
  "bra-sport-sky-varsity": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-sport-sky-varsity.png") as ImageSourcePropType,
  "bra-sport-lilac-yoga": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-sport-lilac-yoga.png") as ImageSourcePropType,
  "bra-sport-red-track": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-sport-red-track.png") as ImageSourcePropType,
  "bra-sport-navy-longline": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-sport-navy-longline.png") as ImageSourcePropType,
  "bra-sport-pink-logo-band": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-sport-pink-logo-band.png") as ImageSourcePropType,
  "bra-strapless-white-smooth": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-strapless-white-smooth.png") as ImageSourcePropType,
  "bra-strapless-heather-gray-bandeau": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-strapless-heather-gray-bandeau.png") as ImageSourcePropType,
  "bra-strapless-black-satin": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-strapless-black-satin.png") as ImageSourcePropType,
  "bra-strapless-blush-ribbed": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-strapless-blush-ribbed.png") as ImageSourcePropType,
  "bra-strapless-sky-pinstripe": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-strapless-sky-pinstripe.png") as ImageSourcePropType,
  "bra-strapless-lavender-soft": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/bras/bra-strapless-lavender-soft.png") as ImageSourcePropType,
  "panty-cotton-thong-white-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-white-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-cream-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-cream-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-heather-gray-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-heather-gray-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-charcoal-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-charcoal-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-black-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-black-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-blush-pink-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-blush-pink-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-hot-pink-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-hot-pink-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-red-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-red-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-coral-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-coral-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-peach-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-peach-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-butter-yellow-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-butter-yellow-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-mint-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-mint-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-sage-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-sage-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-sky-blue-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-sky-blue-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-navy-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-navy-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-lavender-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-lavender-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-purple-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-purple-jersey.png") as ImageSourcePropType,
  "panty-cotton-thong-cocoa-jersey": require("./assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11/panties/panty-cotton-thong-cocoa-jersey.png") as ImageSourcePropType,
  // </codex-sports-cotton-drop-2026-05-11-art>
  // <codex-retail-pilot-2026-05-14-art>
  "pilot-bra-cloud-cotton": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-cloud-cotton.png") as ImageSourcePropType,
  "pilot-panty-cloud-cotton": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-cloud-cotton.png") as ImageSourcePropType,
  "pilot-bra-heather-lounge": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-heather-lounge.png") as ImageSourcePropType,
  "pilot-panty-heather-lounge": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-heather-lounge.png") as ImageSourcePropType,
  "pilot-bra-black-no-show": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-black-no-show.png") as ImageSourcePropType,
  "pilot-panty-black-no-show": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-black-no-show.png") as ImageSourcePropType,
  "pilot-bra-powder-blue-smooth": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-powder-blue-smooth.png") as ImageSourcePropType,
  "pilot-panty-powder-blue-smooth": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-powder-blue-smooth.png") as ImageSourcePropType,
  "pilot-bra-blush-ribbed": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-blush-ribbed.png") as ImageSourcePropType,
  "pilot-panty-blush-ribbed": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-blush-ribbed.png") as ImageSourcePropType,
  "pilot-bra-navy-sport": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-navy-sport.png") as ImageSourcePropType,
  "pilot-panty-navy-sport": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-navy-sport.png") as ImageSourcePropType,
  "pilot-bra-sage-yoga": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-sage-yoga.png") as ImageSourcePropType,
  "pilot-panty-sage-yoga": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-sage-yoga.png") as ImageSourcePropType,
  "pilot-bra-red-modal": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-red-modal.png") as ImageSourcePropType,
  "pilot-panty-red-modal": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-red-modal.png") as ImageSourcePropType,
  "pilot-bra-lavender-modal": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-lavender-modal.png") as ImageSourcePropType,
  "pilot-panty-lavender-modal": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-lavender-modal.png") as ImageSourcePropType,
  "pilot-bra-chocolate-smooth": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-chocolate-smooth.png") as ImageSourcePropType,
  "pilot-panty-chocolate-smooth": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-chocolate-smooth.png") as ImageSourcePropType,
  "pilot-bra-ivory-lace": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-ivory-lace.png") as ImageSourcePropType,
  "pilot-panty-ivory-lace": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-ivory-lace.png") as ImageSourcePropType,
  "pilot-bra-black-lace": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-black-lace.png") as ImageSourcePropType,
  "pilot-panty-black-lace": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-black-lace.png") as ImageSourcePropType,
  "pilot-bra-pink-cotton": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-pink-cotton.png") as ImageSourcePropType,
  "pilot-panty-pink-cotton": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-pink-cotton.png") as ImageSourcePropType,
  "pilot-bra-sky-cotton": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-sky-cotton.png") as ImageSourcePropType,
  "pilot-panty-sky-cotton": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-sky-cotton.png") as ImageSourcePropType,
  "pilot-bra-coral-ribbed": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-coral-ribbed.png") as ImageSourcePropType,
  "pilot-panty-coral-ribbed": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-coral-ribbed.png") as ImageSourcePropType,
  "pilot-bra-mint-seamless": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-mint-seamless.png") as ImageSourcePropType,
  "pilot-panty-mint-seamless": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-mint-seamless.png") as ImageSourcePropType,
  "pilot-bra-leopard-mesh": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-leopard-mesh.png") as ImageSourcePropType,
  "pilot-panty-leopard-mesh": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-leopard-mesh.png") as ImageSourcePropType,
  "pilot-bra-champagne-satin": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-champagne-satin.png") as ImageSourcePropType,
  "pilot-panty-champagne-satin": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-champagne-satin.png") as ImageSourcePropType,
  "pilot-bra-plum-satin": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-plum-satin.png") as ImageSourcePropType,
  "pilot-panty-plum-satin": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-plum-satin.png") as ImageSourcePropType,
  "pilot-bra-emerald-lace": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-emerald-lace.png") as ImageSourcePropType,
  "pilot-panty-emerald-lace": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-emerald-lace.png") as ImageSourcePropType,
  "pilot-bra-butter-cotton": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-butter-cotton.png") as ImageSourcePropType,
  "pilot-panty-butter-cotton": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-butter-cotton.png") as ImageSourcePropType,
  "pilot-bra-charcoal-sport": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-charcoal-sport.png") as ImageSourcePropType,
  "pilot-panty-charcoal-sport": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-charcoal-sport.png") as ImageSourcePropType,
  "pilot-bra-baby-blue-stripe": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-baby-blue-stripe.png") as ImageSourcePropType,
  "pilot-panty-baby-blue-stripe": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-baby-blue-stripe.png") as ImageSourcePropType,
  "pilot-bra-rose-logo-band": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bras/pilot-bra-rose-logo-band.png") as ImageSourcePropType,
  "pilot-panty-rose-logo-band": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/panties/pilot-panty-rose-logo-band.png") as ImageSourcePropType,
  "pilot-top-white-baby-tee": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-white-baby-tee.png") as ImageSourcePropType,
  "pilot-top-black-cropped-tee": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-black-cropped-tee.png") as ImageSourcePropType,
  "pilot-top-gray-oversized-tee": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-gray-oversized-tee.png") as ImageSourcePropType,
  "pilot-top-navy-polo": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-navy-polo.png") as ImageSourcePropType,
  "pilot-top-pink-ribbed-tank": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-pink-ribbed-tank.png") as ImageSourcePropType,
  "pilot-top-white-square-bodysuit": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-white-square-bodysuit.png") as ImageSourcePropType,
  "pilot-top-lavender-cardigan": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-lavender-cardigan.png") as ImageSourcePropType,
  "pilot-top-oatmeal-front-tuck-sweater": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-oatmeal-front-tuck-sweater.png") as ImageSourcePropType,
  "pilot-top-sage-half-zip": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-sage-half-zip.png") as ImageSourcePropType,
  "pilot-top-black-blazer": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-black-blazer.png") as ImageSourcePropType,
  "pilot-top-denim-jacket": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-denim-jacket.png") as ImageSourcePropType,
  "pilot-top-cream-button-down": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-cream-button-down.png") as ImageSourcePropType,
  "pilot-top-green-cami": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-green-cami.png") as ImageSourcePropType,
  "pilot-top-plaid-shacket": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/tops/pilot-top-plaid-shacket.png") as ImageSourcePropType,
  "pilot-pants-light-straight-jeans": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bottoms/pilot-pants-light-straight-jeans.png") as ImageSourcePropType,
  "pilot-pants-dark-flare-jeans": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bottoms/pilot-pants-dark-flare-jeans.png") as ImageSourcePropType,
  "pilot-pants-black-leggings": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bottoms/pilot-pants-black-leggings.png") as ImageSourcePropType,
  "pilot-pants-gray-joggers": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bottoms/pilot-pants-gray-joggers.png") as ImageSourcePropType,
  "pilot-pants-olive-cargo": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bottoms/pilot-pants-olive-cargo.png") as ImageSourcePropType,
  "pilot-pants-khaki-wide-trouser": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bottoms/pilot-pants-khaki-wide-trouser.png") as ImageSourcePropType,
  "pilot-pants-denim-cutoff-shorts": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bottoms/pilot-pants-denim-cutoff-shorts.png") as ImageSourcePropType,
  "pilot-pants-black-biker-shorts": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bottoms/pilot-pants-black-biker-shorts.png") as ImageSourcePropType,
  "pilot-pants-white-tennis-skirt": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bottoms/pilot-pants-white-tennis-skirt.png") as ImageSourcePropType,
  "pilot-pants-cream-linen": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/bottoms/pilot-pants-cream-linen.png") as ImageSourcePropType,
  "pilot-shoes-white-dad-sneakers": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/shoes/pilot-shoes-white-dad-sneakers.png") as ImageSourcePropType,
  "pilot-shoes-black-ballet-flats": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/shoes/pilot-shoes-black-ballet-flats.png") as ImageSourcePropType,
  "pilot-shoes-tan-slides": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/shoes/pilot-shoes-tan-slides.png") as ImageSourcePropType,
  "pilot-shoes-chestnut-mini-boots": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/shoes/pilot-shoes-chestnut-mini-boots.png") as ImageSourcePropType,
  "pilot-shoes-red-high-tops": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/shoes/pilot-shoes-red-high-tops.png") as ImageSourcePropType,
  "pilot-hosiery-white-crew-socks": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/hosiery/pilot-hosiery-white-crew-socks.png") as ImageSourcePropType,
  "pilot-hosiery-black-sheer-tights": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/hosiery/pilot-hosiery-black-sheer-tights.png") as ImageSourcePropType,
  "pilot-hosiery-pearl-gray-pantyhose": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/hosiery/pilot-hosiery-pearl-gray-pantyhose.png") as ImageSourcePropType,
  "pilot-hosiery-gray-knee-socks": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/hosiery/pilot-hosiery-gray-knee-socks.png") as ImageSourcePropType,
  "pilot-hosiery-lace-ankle-socks": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/hosiery/pilot-hosiery-lace-ankle-socks.png") as ImageSourcePropType,
  "pilot-accessory-reading-glasses": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/accessories/pilot-accessory-reading-glasses.png") as ImageSourcePropType,
  "pilot-accessory-tortoise-claw-clip": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/accessories/pilot-accessory-tortoise-claw-clip.png") as ImageSourcePropType,
  "pilot-accessory-pink-scrunchie": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/accessories/pilot-accessory-pink-scrunchie.png") as ImageSourcePropType,
  "pilot-accessory-canvas-tote": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/accessories/pilot-accessory-canvas-tote.png") as ImageSourcePropType,
  "pilot-accessory-black-belt": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/accessories/pilot-accessory-black-belt.png") as ImageSourcePropType,
  "pilot-accessory-baseball-cap": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/accessories/pilot-accessory-baseball-cap.png") as ImageSourcePropType,
  "pilot-accessory-gold-hoops": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/accessories/pilot-accessory-gold-hoops.png") as ImageSourcePropType,
  "pilot-swim-black-underwire-bikini": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/swim/pilot-swim-black-underwire-bikini.png") as ImageSourcePropType,
  "pilot-swim-cobalt-one-piece": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/swim/pilot-swim-cobalt-one-piece.png") as ImageSourcePropType,
  "pilot-swim-floral-balconette": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/swim/pilot-swim-floral-balconette.png") as ImageSourcePropType,
  "pilot-swim-white-linen-coverup": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/swim/pilot-swim-white-linen-coverup.png") as ImageSourcePropType,
  "pilot-swim-red-high-waist": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/swim/pilot-swim-red-high-waist.png") as ImageSourcePropType,
  "pilot-swim-striped-rashguard": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/swim/pilot-swim-striped-rashguard.png") as ImageSourcePropType,
  "pilot-swim-green-cheeky-bikini": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/swim/pilot-swim-green-cheeky-bikini.png") as ImageSourcePropType,
  "pilot-makeup-brown-mascara-glow": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/beauty/pilot-makeup-brown-mascara-glow.png") as ImageSourcePropType,
  "pilot-makeup-berry-gloss": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/beauty/pilot-makeup-berry-gloss.png") as ImageSourcePropType,
  "pilot-nails-short-gray-gloss": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/beauty/pilot-nails-short-gray-gloss.png") as ImageSourcePropType,
  "pilot-nails-pink-chrome-almond": require("./assets/generated/flux/item-cards/retail-pilot-2026-05-14/beauty/pilot-nails-pink-chrome-almond.png") as ImageSourcePropType,
  // </codex-retail-pilot-2026-05-14-art>
};

// ─── Constants ────────────────────────────────────────────────────────────────

const { width: SW } = Dimensions.get('window');
const SWIPE_THRESHOLD = 72;
const SAVE_KEY = 'glow-streak-v2';
const ECONOMY_SAVE_KEY = 'cotton-club-economy-v1';
const DOLLS_KEY = 'cotton-club-dolls-v1';
const DOLL_SEED_VERSION_KEY = 'cotton-club-doll-seed-version';
const MIA_JADE_SEED_VERSION = 'mia-jade-no-anthony-v3';
const PHOTO_GALLERY_KEY = 'cotton-club-photo-gallery-v1';
const SAVED_AVATAR_KEY = 'cotton-club-saved-avatar-v1';
const TRADING_CARDS_KEY = 'cotton-club-trading-cards-v1';
const CUSTOM_COLLECTIONS_KEY = 'cotton-club-custom-collections-v1';
const SAVED_FITS_KEY = 'cotton-club-saved-fits-v1';
const FAVORITE_ITEMS_KEY = 'cotton-club-favorite-items-v1';
const SEEN_ITEMS_KEY = 'cotton-club-seen-items-v1';
const RETAIL_PILOT_GIFT_KEY = 'cotton-club-retail-pilot-gift-2026-05-14';
const RETAIL_PILOT_TAG = 'pilot-100';
const GEN_RERUN_SUGGESTIONS = [
  'make the equipped item pattern more exact and clearly visible',
  'center her face in the RPG closet avatar crop, full head visible, eyes upper third, no chopped forehead or chin',
  'use softer pink boutique lighting and a cleaner premium pose',
];
const AVATAR_FACE_CROP_STYLE = {
  resizeMode: 'contain',
  objectFit: 'contain',
  objectPosition: 'center top',
} as any;
const GENERATED_PHOTO_FIT_STYLE = {
  resizeMode: 'contain',
  objectFit: 'contain',
  objectPosition: 'center center',
} as any;
const GENERATED_PHOTO_STAGE_STYLE = {
  resizeMode: 'contain',
  objectFit: 'contain',
  objectPosition: 'center top',
} as any;
const GENERATED_PHOTO_COVER_TOP_STYLE = {
  objectFit: 'cover',
  objectPosition: 'center top',
} as any;
const POLKA_DOTS = Array.from({ length: 48 }, (_, i) => ({
  left: `${(i * 23) % 96}%` as `${number}%`,
  top: `${(i * 37) % 94}%` as `${number}%`,
  size: 7 + (i % 4) * 3,
  opacity: 0.28 + (i % 3) * 0.12,
}));
const isStablePhotoUri = (uri: string | null | undefined) => !!uri && (uri.startsWith('data:image/') || /^https?:\/\//.test(uri));
const slugifyText = (value: string) =>
  value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64) || 'collection';
const CATALOG_TYPE_FILTERS = [
  { id: 'all', label: 'All Types', tokens: [] },
  { id: 'favorites', label: 'Favorites', tokens: [] },
  { id: 'thong', label: 'Thongs', tokens: ['thong'] },
  { id: 'string', label: 'String', tokens: ['string', 'v-string'] },
  { id: 'bikini', label: 'Bikini', tokens: ['bikini'] },
  { id: 'cheeky', label: 'Cheeky', tokens: ['cheeky'] },
  { id: 'tanga', label: 'Tanga', tokens: ['tanga'] },
  { id: 'brief', label: 'Briefs', tokens: ['brief'] },
  { id: 'high', label: 'High Cut', tokens: ['high-leg', 'high-waist', 'high-waisted', 'v-cut'] },
  { id: 'hipster', label: 'Hipster', tokens: ['hipster'] },
  { id: 'boyshort', label: 'Boyshort', tokens: ['boyshort'] },
  { id: 'brazilian', label: 'Brazilian', tokens: ['brazilian'] },
  { id: 'ruffle', label: 'Ruffle', tokens: ['ruffle', 'tap', 'french'] },
  { id: 'bra', label: 'Bras', tokens: ['bra', 'bralette', 'balconette', 'plunge', 'demi', 'longline', 'softcup', 'bustier'] },
  { id: 'bralette', label: 'Bralette', tokens: ['bralette'] },
  { id: 'plunge', label: 'Plunge', tokens: ['plunge'] },
  { id: 'longline', label: 'Longline', tokens: ['longline', 'corset', 'bustier'] },
  { id: 'sport', label: 'Sport', tokens: ['sports', 'sport'] },
  { id: 'socks', label: 'Socks', tokens: ['sock', 'socks'] },
  { id: 'tights', label: 'Tights', tokens: ['tights'] },
  { id: 'stockings', label: 'Stockings', tokens: ['stocking', 'stockings', 'thigh-high', 'thigh high'] },
  { id: 'pantyhose', label: 'Pantyhose', tokens: ['pantyhose'] },
  { id: 'jewelry', label: 'Jewelry', tokens: ['choker', 'necklace', 'earrings', 'bracelet', 'anklet', 'hoop', 'pearl', 'chain'] },
  { id: 'leather', label: 'Leather', tokens: ['leather', 'moto', 'catwoman'] },
  { id: 'masks', label: 'Masks', tokens: ['mask', 'hood'] },
  { id: 'props', label: 'Props', tokens: ['prop', 'tassel', 'whip'] },
  { id: 'hats', label: 'Hats', tokens: ['hat', 'cap', 'beanie', 'bucket', 'sunhat', 'cowboy hat', 'beret', 'visor'] },
  { id: 'rings', label: 'Rings', tokens: ['ring', 'rings'] },
  { id: 'chokers', label: 'Chokers', tokens: ['choker', 'collar'] },
  { id: 'chains', label: 'Chains', tokens: ['chain', 'body chain', 'waist chain', 'belly chain'] },
  { id: 'hair-accessory', label: 'Hair', tokens: ['hair', 'clip', 'scrunchie', 'headband', 'comb', 'barrette'] },
  { id: 'garter-accessory', label: 'Garter', tokens: ['garter'] },
  { id: 'gloves', label: 'Gloves', tokens: ['glove', 'gloves'] },
  { id: 'bag', label: 'Bags', tokens: ['bag', 'clutch', 'pouch', 'case'] },
  { id: 'pants', label: 'Pants', tokens: ['pants', 'jeans', 'shorts', 'yoga', 'pajama', 'lounge'] },
  { id: 'jeans', label: 'Jeans', tokens: ['jeans', 'denim'] },
  { id: 'cargos', label: 'Cargo', tokens: ['cargo', 'utility'] },
  { id: 'sweats', label: 'Sweats', tokens: ['sweatpants', 'joggers', 'sweat'] },
  { id: 'pajamas', label: 'Pajamas', tokens: ['pajama', 'pajamas', 'sleep', 'sleepwear', 'bedtime', 'nightgown', 'robe', 'slipper', 'slippers', 'sleep mask', 'lounge'] },
  { id: 'tattoos', label: 'Tattoos', tokens: ['tattoo', 'temporary tattoo', 'transfer'] },
  { id: 'hair-style', label: 'Hair', tokens: ['hair', 'hairstyle', 'waves', 'bun', 'braid', 'bob', 'pony', 'curls', 'bangs'] },
  { id: 'hair-long', label: 'Long Hair', tokens: ['long', 'extra-long', 'extension', 'mermaid', 'v-cut'] },
  { id: 'hair-short', label: 'Short Hair', tokens: ['short', 'pixie', 'bob', 'lob', 'cropped'] },
  { id: 'hair-bangs', label: 'Bangs', tokens: ['bangs', 'fringe', 'curtain'] },
  { id: 'hair-curls', label: 'Curls', tokens: ['curl', 'curls', 'curly', 'ringlet', 'corkscrew'] },
  { id: 'hair-waves', label: 'Waves', tokens: ['wave', 'waves', 'wavy', 'blowout'] },
  { id: 'hair-braids', label: 'Braids', tokens: ['braid', 'braids', 'braided', 'cornrow', 'fishtail'] },
  { id: 'hair-updo', label: 'Updos', tokens: ['bun', 'updo', 'chignon', 'top knot', 'ponytail', 'pony'] },
  { id: 'hair-y2k', label: 'Y2K Hair', tokens: ['y2k', 'clip', 'space buns', 'bubble', 'crimped'] },
  { id: 'hair-color', label: 'Color', tokens: ['color', 'brunette', 'blonde', 'red', 'pink', 'lavender', 'silver', 'black'] },
  { id: 'hair-brunette', label: 'Brunette', tokens: ['brunette', 'brown', 'espresso', 'chocolate'] },
  { id: 'hair-blonde', label: 'Blonde', tokens: ['blonde', 'platinum', 'butter', 'bronde'] },
  { id: 'hair-red', label: 'Red Hair', tokens: ['red hair', 'copper', 'strawberry', 'cherry cola'] },
  { id: 'hair-fantasy', label: 'Fantasy Hair', tokens: ['pastel', 'lavender', 'mint', 'aqua', 'rose gold', 'silver', 'neon', 'split-dye'] },
  { id: 'makeup', label: 'Makeup', tokens: ['makeup', 'gloss', 'lip', 'blush', 'mascara', 'eyeliner', 'shadow'] },
  { id: 'soft-glam', label: 'Soft Glam', tokens: ['soft glam', 'natural', 'dewy', 'peach', 'rose'] },
  { id: 'night-glam', label: 'Night Glam', tokens: ['smoky', 'winged', 'glitter', 'red lip', 'date night'] },
  { id: 'nails', label: 'Nails', tokens: ['nail', 'manicure', 'pedicure', 'toe', 'acrylic', 'stiletto', 'almond'] },
  { id: 'shirts', label: 'Shirts', tokens: ['shirt', 'tee', 'blouse', 'button-up', 'button up', 'polo'] },
  { id: 'jerseys', label: 'Jerseys', tokens: ['jersey', 'football', 'honolulu'] },
  { id: 'tanks', label: 'Tanks', tokens: ['tank', 'cami', 'camisole', 'tube top'] },
  { id: 'crop-tops', label: 'Crop Tops', tokens: ['crop', 'cropped', 'baby crop'] },
  { id: 'hoodies', label: 'Hoodies', tokens: ['hoodie', 'sweatshirt', 'crewneck'] },
  { id: 'sweaters', label: 'Sweaters', tokens: ['sweater', 'knit', 'thermal', 'cardigan'] },
  { id: 'corsets', label: 'Corsets', tokens: ['corset', 'bustier', 'bodysuit'] },
  { id: 'jackets', label: 'Jackets', tokens: ['jacket', 'cardigan', 'hoodie', 'coat', 'blazer'] },
  { id: 'coats', label: 'Coats', tokens: ['coat', 'trench', 'puffer', 'raincoat', 'shacket'] },
  { id: 'dresses', label: 'Dresses', tokens: ['dress', 'mini dress', 'sundress', 'catsuit'] },
  { id: 'sundresses', label: 'Sundresses', tokens: ['sundress', 'picnic', 'eyelet', 'floral dress'] },
  { id: 'business', label: 'Business', tokens: ['business', 'office', 'blazer', 'secretary', 'chinos', 'loafers'] },
  { id: 'sneakers', label: 'Sneakers', tokens: ['sneaker', 'sneakers', 'running', 'canvas'] },
  { id: 'sandals', label: 'Sandals', tokens: ['sandals', 'flip flops', 'clogs', 'cork'] },
  { id: 'boots', label: 'Boots', tokens: ['boots', 'boot', 'knee-high', 'cowboy'] },
  { id: 'heels', label: 'Heels', tokens: ['heels', 'heel', 'platform'] },
  { id: 'loafers', label: 'Loafers', tokens: ['loafers', 'loafer'] },
  { id: 'goofy', label: 'Goofy', tokens: ['goofy', 'playful', 'holiday', 'clogs', 'rain boots'] },
  { id: 'season-spring', label: 'Spring', tokens: ['spring', 'rain', 'raincoat'] },
  { id: 'season-summer', label: 'Summer', tokens: ['summer', 'beach', 'sunhat', 'flip flops', 'sandals'] },
  { id: 'season-fall', label: 'Fall', tokens: ['fall', 'flannel', 'plaid', 'leather', 'denim jacket'] },
  { id: 'season-winter', label: 'Winter', tokens: ['winter', 'puffer', 'beanie', 'cable-knit', 'thermal', 'boots'] },
  { id: 'shorts', label: 'Shorts', tokens: ['shorts', 'hot shorts', 'boxer shorts', 'bloomers'] },
  { id: 'yoga', label: 'Yoga', tokens: ['yoga', 'leggings', 'flare yoga'] },
  { id: 'denim', label: 'Denim', tokens: ['denim', 'jean', 'jeans'] },
  { id: 'lounge', label: 'Lounge', tokens: ['lounge', 'pajama', 'sleep', 'sweat', 'velour'] },
  { id: 'sheer-clothes', label: 'Sheer Clothes', tokens: ['sheer', 'mesh', 'chiffon', 'lace top'] },
  { id: 'latex', label: 'Latex', tokens: ['latex'] },
  { id: 'costume', label: 'Costume', tokens: ['costume', 'angel', 'devil', 'maid', 'bunny', 'sailor', 'cheer', 'witchy'] },
  { id: 'uniforms', label: 'Uniforms', tokens: ['uniform', 'school', 'nurse', 'maid', 'sailor', 'cheer', 'secretary', 'flight'] },
  { id: 'swim', label: 'Swim', tokens: ['swim', 'bikini', 'one-piece', 'cover-up', 'sarong', 'beach'] },
  { id: 'one-piece', label: 'One-Piece', tokens: ['one-piece', 'one piece', 'maillot'] },
  { id: 'cover-up', label: 'Cover-Ups', tokens: ['cover-up', 'coverup', 'sarong', 'rashguard', 'beach dress'] },
  { id: 'logo-tees', label: 'Logo Tees', tokens: ['logo', 'wordmark', 'monogram', 'graphic', 'script', 'varsity'] },
  { id: 'gym', label: 'Gym Gear', tokens: ['gym', 'fitness', 'athletic', 'workout', 'yoga', 'tennis', 'compression', 'sports'] },
  { id: 'retro', label: 'Retro', tokens: ['retro', 'ringer', 'vintage', 'pinstripe', 'gingham'] },
  { id: 'skirts', label: 'Skirts', tokens: ['skirt', 'mini', 'micro', 'midi', 'maxi', 'pleated'] },
  { id: 'mini-skirts', label: 'Mini Skirts', tokens: ['mini skirt', 'micro skirt', 'very short', 'ultra-short'] },
];
const HAIR_REFERENCE_FILTER_IDS = [
  'all',
  'hair-short',
  'hair-long',
  'hair-bangs',
  'hair-curls',
  'hair-waves',
  'hair-braids',
  'hair-updo',
  'hair-y2k',
] as const;
const CATALOG_COLOR_FILTERS = [
  { id: 'all', label: 'All Colors', tokens: [] },
  { id: 'pink', label: 'Pink', tokens: ['pink', 'rose', 'blush', 'raspberry', 'peach'] },
  { id: 'white', label: 'White', tokens: ['white', 'ivory', 'cream', 'vanilla', 'buttercream', 'coconut'] },
  { id: 'black', label: 'Black', tokens: ['black', 'midnight', 'charcoal'] },
  { id: 'red', label: 'Red', tokens: ['red', 'scarlet', 'ruby', 'crimson', 'cherry'] },
  { id: 'blue', label: 'Blue', tokens: ['blue', 'aqua', 'teal', 'seafoam', 'ice', 'denim'] },
  { id: 'green', label: 'Green', tokens: ['green', 'emerald', 'mint', 'lime', 'sea-glass'] },
  { id: 'purple', label: 'Purple', tokens: ['purple', 'lilac', 'lavender', 'violet', 'plum'] },
  { id: 'yellow', label: 'Yellow', tokens: ['yellow', 'lemon', 'gold', 'marigold'] },
  { id: 'orange', label: 'Orange', tokens: ['orange', 'papaya', 'coral', 'caramel'] },
  { id: 'tropical', label: 'Tropical', tokens: ['tropic', 'tropical', 'orchid', 'hibiscus', 'banana', 'lagoon', 'papaya'] },
  { id: 'lace', label: 'Lace', tokens: ['lace', 'lacy', 'eyelet', 'pointelle'] },
  { id: 'sheer', label: 'Sheer', tokens: ['sheer', 'mesh', 'fishnet', 'translucent'] },
  { id: 'shine', label: 'Shiny', tokens: ['satin', 'silk', 'glossy', 'velvet', 'foil', 'rhinestone'] },
  { id: 'vintage', label: 'Vintage', tokens: ['vintage', 'retro', 'pinup', 'deco', 'cabaret', 'starlet', 'mid-century', 'hollywood'] },
];

type EquipSlot = GlowItem['slot'] | 'layer';

const FILTER_IDS_BY_SLOT: Partial<Record<EquipSlot, string[]>> = {
  panty: ['all', 'favorites', 'thong', 'string', 'bikini', 'cheeky', 'tanga', 'brief', 'high', 'hipster', 'boyshort', 'brazilian', 'ruffle', 'leather'],
  bra: ['all', 'favorites', 'bra', 'bralette', 'plunge', 'longline', 'sport', 'corsets', 'leather'],
  hosiery: ['all', 'favorites', 'socks', 'tights', 'stockings', 'pantyhose'],
  accessory: ['all', 'favorites', 'hats', 'jewelry', 'rings', 'chokers', 'chains', 'masks', 'pajamas', 'props', 'hair-accessory', 'garter-accessory', 'gloves', 'bag', 'tattoos', 'leather', 'season-summer', 'season-winter'],
  pants: ['all', 'favorites', 'pants', 'jeans', 'denim', 'cargos', 'sweats', 'skirts', 'mini-skirts', 'shorts', 'yoga', 'pajamas', 'lounge', 'business', 'season-summer', 'season-fall', 'season-winter', 'latex', 'leather'],
  outfit: ['all', 'favorites', 'shirts', 'logo-tees', 'gym', 'pajamas', 'jerseys', 'tanks', 'crop-tops', 'hoodies', 'sweaters', 'corsets', 'jackets', 'coats', 'dresses', 'sundresses', 'business', 'season-spring', 'season-summer', 'season-fall', 'season-winter', 'sheer-clothes', 'latex', 'leather', 'costume', 'uniforms'],
  layer: ['all', 'favorites', 'jackets', 'coats', 'hoodies', 'sweaters', 'business', 'season-spring', 'season-fall', 'season-winter', 'leather'],
  hair: ['all', 'favorites', 'hair-short', 'hair-long', 'hair-bangs', 'hair-curls', 'hair-waves', 'hair-braids', 'hair-updo', 'hair-y2k'],
  hairColor: ['all', 'favorites', 'hair-brunette', 'hair-blonde', 'hair-red', 'hair-fantasy'],
  makeup: ['all', 'favorites', 'makeup', 'soft-glam', 'night-glam'],
  nails: ['all', 'favorites', 'nails'],
  shoes: ['all', 'favorites', 'sneakers', 'sandals', 'boots', 'heels', 'loafers', 'pajamas', 'goofy', 'business', 'season-summer', 'season-fall', 'season-winter'],
  swim: ['all', 'favorites', 'bikini', 'one-piece', 'cover-up', 'sport', 'string', 'high', 'retro', 'tropical', 'swim'],
};

const C = {
  black:    '#2B1221',
  panel:    '#FFF7FB',
  lift:     '#FFF0F7',
  wine:     '#9B2F66',
  rose:     '#FF5B9B',
  blush:    '#FFD6E8',
  gold:     '#F2C84B',
  green:    '#24B37A',
  mint:     '#83DDB0',
  white:    '#8D3162',
  pale:     '#9A5277',
  muted:    '#B36B91',
  line:     '#FF9AC2',
  danger:   '#D93A58',
  overlay:  'rgba(43,18,33,0.42)',
};

// ─── Types ───────────────────────────────────────────────────────────────────

type Bars    = Record<GlowBar, number>;
type Equipped = Partial<Record<EquipSlot, GlowItem>>;
type MenuTab = 'closet' | 'feed' | 'story';
type ClosetTab = 'outfit' | 'underwear' | 'hosiery' | 'beauty' | 'extras' | 'beach';
type AppContext = 'cotton' | 'velvet';
type GameMode = 'launch' | 'avatar' | 'story' | 'match' | 'studio' | 'settings';
type GenerationQuality = 'cheap' | 'quality';
type MuseVoice = 'founder' | 'romantic' | 'bold' | 'polished' | 'goofy' | 'mysterious';
type DollFaceFeatures = {
  faceShape?: string;
  eyeShape?: string;
  eyeColor?: string;
  eyeSpacing?: string;
  eyebrows?: string;
  nose?: string;
  lips?: string;
  cheekbones?: string;
  jawline?: string;
  skinTexture?: string;
  smile?: string;
  distinguishing?: string;
};

type DollProfile = {
  id: string;
  name: string;
  age: number;
  ethnicity: string;
  skinTone: string;
  hairStyle: string;
  hairColor: string;
  height: string;
  weight: string;
  bodyShape: string;
  bust: string;
  hips: string;
  location: string;
  // Vision-derived descriptive seeds. Inlined into every gen prompt to anchor
  // identity across photo shoots.
  face?: string;
  vibe?: string;
  voice?: MuseVoice;
  hairLength?: string;
  hairTexture?: string;
  features?: DollFaceFeatures;
  thumbnailUri?: string;     // image used in the doll picker; auto-set from latest gen
  inspirationUri?: string;   // source photo data URI used as the doll identity reference
  createdAt?: string;
};
type GeneratedPhoto = {
  id: string;
  uri: string;
  underwearUri?: string;
  prompt: string;
  negative: string;
  promptPatch?: string;
  createdAt: string;
  equippedIds: Partial<Record<EquipSlot, string>>;
  // 'combo' = one generated sheet with multiple outfit states.
  // The display layer crops the image accordingly.
  layer?: 'full' | 'underwear' | 'outerwear' | 'combo';
  comboLayout?: 'diptych' | 'grid4' | 'grid5';
  // Doll this shoot belongs to. The gallery is filtered to the active doll's
  // photos so each model has its own history. Older photos without a dollId
  // are treated as belonging to the first doll (backward compat).
  dollId?: string;
};
type SavedFit = {
  id: string;
  name: string;
  createdAt: string;
  dollId?: string;
  equippedIds: GeneratedPhoto['equippedIds'];
};
type TradingCardSave = {
  id: string;
  photoId: string;
  photoUri: string;
  dollName: string;
  side: DiptychSide;
  cropMode: ShareCropMode;
  zoom: number;
  offsetX: number;
  offsetY: number;
  createdAt: string;
};
type CustomCollection = {
  id: string;
  name: string;
  description: string;
  theme: string;
  itemIds: string[];
  createdAt: string;
};
type CollectionDraft = CustomCollection & {
  items: GlowItem[];
};
type WheelPrize = {
  recipe: StudioRecipe;
  odds: number;
};
type ShootMode = 'dressing' | 'random' | 'custom';
type ShareCropMode = 'portrait' | 'vertical';
type WorkbenchTab = 'scene' | 'outfit';
type PosePreset = {
  label: string;
  prompt: string;
};
type SceneDraft = {
  location: string;
  props: string;
  lighting: string;
  mood: string;
  camera: string;
};

const DOLL_ETHNICITIES = [
  'not specified',
  'Black / African American',
  'White / European',
  'Latina',
  'East Asian',
  'South Asian',
  'Middle Eastern',
  'Indigenous',
  'Pacific Islander',
  'Mixed / multiracial',
];
const DOLL_SKIN_TONES = ['fair', 'light olive', 'tan', 'deep brown', 'rich dark'];
const DOLL_HAIR_STYLES = ['soft waves', 'messy bun', 'sleek bob', 'high ponytail', 'long curls', 'braids'];
const DOLL_HAIR_COLORS = ['brunette', 'black', 'blonde', 'copper red', 'pastel pink', 'lavender'];
const DOLL_HEIGHTS = ['petite', 'average height', 'tall', 'statuesque'];
const DOLL_WEIGHTS = ['slim', 'soft curvy', 'athletic', 'thick curvy', 'plus curvy'];
const DOLL_BUST = ['small bust', 'medium bust', 'full bust', 'very full bust'];
const DOLL_HIPS = ['small hips', 'curvy hips', 'full hips', 'very full hips'];
const DOLL_BODY_SHAPES = [
  { id: 'balanced', label: 'Balanced', prompt: 'balanced natural proportions', shoulder: 50, waist: 35, hips: 50 },
  { id: 'hourglass', label: 'Hourglass', prompt: 'hourglass silhouette with defined waist', shoulder: 54, waist: 30, hips: 56 },
  { id: 'pear', label: 'Pear', prompt: 'pear-shaped silhouette with fuller hips', shoulder: 43, waist: 32, hips: 58 },
  { id: 'athletic', label: 'Athletic', prompt: 'athletic toned silhouette with strong shoulders', shoulder: 56, waist: 36, hips: 48 },
  { id: 'straight', label: 'Straight', prompt: 'straight column silhouette with subtle curves', shoulder: 46, waist: 40, hips: 46 },
  { id: 'soft-plus', label: 'Soft Plus', prompt: 'soft plus-size curvy silhouette', shoulder: 58, waist: 50, hips: 64 },
  { id: 'top-curvy', label: 'Top Curvy', prompt: 'top-curvy silhouette with fuller bust and narrower hips', shoulder: 58, waist: 36, hips: 46 },
  { id: 'petite-curvy', label: 'Petite Curvy', prompt: 'petite curvy silhouette with compact proportions', shoulder: 48, waist: 31, hips: 54 },
];
const DOLL_HAIR_LENGTHS = ['pixie short', 'chin length', 'shoulder length', 'mid-back length', 'waist length'];
const DOLL_HAIR_TEXTURES = ['straight', 'soft waves', 'loose curls', 'tight curls', 'braided texture'];
const DOLL_VIBES = [
  'sweet boutique model',
  'confident catalog model',
  'goofy campus girl',
  'quiet luxury muse',
  'sporty girl-next-door',
  'nightlife fashion girl',
  'soft romantic doll',
  'bold editorial doll',
];
const DOLL_NAME_POOL = [
  'Lucy',
  'Mia',
  'Ava',
  'Sienna',
  'Riley',
  'Chloe',
  'Nora',
  'Zoey',
  'Lila',
  'Maya',
  'Harper',
  'Jade',
  'Ivy',
  'Ruby',
  'Tessa',
  'Brielle',
];
const DOLL_LOCATIONS = [
  'Dorm Room',
  'Pink Closet',
  'Mansion',
  'Yacht',
  'Beach Cabana',
  'Luxury Hotel',
  'Rooftop Pool',
  'Boutique Studio',
  'Barn',
  'Cornfield',
  'Club Setting',
  'Apartment',
  'Ski Resort',
  'Hospital Studio',
  'Arcade',
  'Office Building',
];
const SCENE_LOCATIONS = [
  'Pink dressing room',
  'Luxury hotel suite',
  'Silk vanity room',
  'Rooftop at golden hour',
  'Yacht deck',
  'Boutique mirror studio',
  'Rainy apartment window',
  'Velvet lounge',
  'Beach cabana',
  'Arcade neon booth',
  'Downtown sidewalk',
  'Coffee shop corner',
  'Garden greenhouse',
  'Fashion office',
  'Barn loft',
  'Cornfield sunset',
  'Ski lodge',
  'Hotel hallway',
  'Poolside cabana',
  'Backstage dressing tent',
  'Linen chaise lounge',
  'Golden beach chair',
  'Hotel balcony daybed',
  'Yacht sunpad',
  'Silk sofa studio',
  'Resort lounge terrace',
];
const SCENE_PROPS = [
  'lace curtains',
  'pink rotary phone',
  'silk sheets',
  'vanity mirror',
  'roses and perfume',
  'shopping bags',
  'champagne glass',
  'soft rug',
  'neon sign',
  'pearls and ribbons',
  'magazine stack',
  'chrome clothing rack',
  'studio fan',
  'fresh flowers',
  'coffee cup',
  'vintage trunk',
  'designer chair',
  'soft spotlight',
  'chaise lounge and silk pillows',
  'striped beach chair and towel',
  'pool umbrella and glossy magazine',
  'linen sofa and soft throw',
  'yacht cushions and ocean railing',
  'gold satin daybed and sheer curtains',
];
const SCENE_LIGHTING = [
  'soft window light',
  'golden hour glow',
  'pink neon edge light',
  'flash editorial',
  'warm vanity bulbs',
  'moody club lighting',
  'clean catalog lighting',
  'cinematic rim light',
  'overcast outdoor softbox',
  'sunset rim glow',
  'cool fluorescent editorial',
  'hard flash paparazzi look',
  'soft sheer-curtain daylight',
  'golden poolside haze',
  'glossy social-camera flash',
  'warm sunset beach flare',
];
const SCENE_MOODS = [
  'premium model portfolio',
  'playful candid',
  'romantic soft glam',
  'confident editorial',
  'luxury catalog',
  'goofy cute',
  'serious fashion campaign',
  'street-style cool',
  'dreamy cozy editorial',
  'high-fashion dramatic',
  'fresh commercial lifestyle',
  'relaxed lounge glamour',
  'sunlit swim editorial',
  'artful catalog confidence',
  'playful behind-the-scenes',
];
const SCENE_CAMERAS = [
  'full body portrait',
  'three-quarter fashion shot',
  'mirror selfie editorial',
  'low angle runway feel',
  'clean trading-card crop',
  'street-style candid crop',
  'editorial magazine cover crop',
  'soft close-up crop',
  'wide environmental portrait',
  'reclined lounge editorial',
  'beach-chair diagonal full body',
  'over-shoulder rear-fit portrait',
  'seated legs-angled catalog pose',
];
const ART_DIRECTION_PRESETS: { id: string; title: string; lesson: string; draft: SceneDraft }[] = [
  {
    id: 'golden-editorial',
    title: 'Golden Editorial',
    lesson: 'Warm backlight creates shape. Keep the background simple so the clothing silhouette reads first.',
    draft: { location: 'Rooftop at golden hour', props: 'minimal stool and wind movement', lighting: 'golden hour glow', mood: 'confident editorial', camera: 'full body portrait' },
  },
  {
    id: 'catalog-clean',
    title: 'Clean Catalog',
    lesson: 'Soft even light is best when you need the garment details, colors, and cut to be easy to inspect.',
    draft: { location: 'Boutique mirror studio', props: 'plain backdrop and garment rack', lighting: 'clean catalog lighting', mood: 'luxury catalog', camera: 'full body portrait' },
  },
  {
    id: 'neon-story',
    title: 'Neon Story',
    lesson: 'Edge light and colored shadows add drama. Use it when the outfit needs attitude more than accuracy.',
    draft: { location: 'Arcade neon booth', props: 'neon sign', lighting: 'pink neon edge light', mood: 'playful candid', camera: 'three-quarter fashion shot' },
  },
  {
    id: 'soft-glam',
    title: 'Soft Glam',
    lesson: 'Low contrast and soft props make romantic pieces feel premium instead of loud.',
    draft: { location: 'Silk vanity room', props: 'roses and perfume', lighting: 'warm vanity bulbs', mood: 'romantic soft glam', camera: 'clean trading-card crop' },
  },
  {
    id: 'lounge-lines',
    title: 'Lounge Lines',
    lesson: 'A chaise, sofa, or daybed gives the model something to lean into, creating S-curves while keeping fit details readable.',
    draft: { location: 'Linen chaise lounge', props: 'chaise lounge and silk pillows', lighting: 'soft sheer-curtain daylight', mood: 'relaxed lounge glamour', camera: 'reclined lounge editorial' },
  },
  {
    id: 'beach-diagonal',
    title: 'Beach Diagonal',
    lesson: 'Beach chairs and loungers create natural diagonal lines. Use them when swimwear, sandals, and airy pieces need movement.',
    draft: { location: 'Golden beach chair', props: 'striped beach chair and towel', lighting: 'warm sunset beach flare', mood: 'sunlit swim editorial', camera: 'beach-chair diagonal full body' },
  },
];
const SCENE_STYLE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'noir', label: 'Noir' },
  { id: 'glam', label: 'Glam' },
  { id: 'playful', label: 'Playful' },
];
const SCENE_MOOD_CARDS: { id: string; title: string; filter: string; group: 'indoors' | 'outdoors' | 'studio'; draft: SceneDraft; palette: string[]; cue: string }[] = [
  {
    id: 'bw-noir',
    title: 'Black & White Noir',
    filter: 'noir',
    group: 'indoors',
    draft: { location: 'Velvet lounge', props: 'single chair and shadowed mirror', lighting: 'cinematic rim light', mood: 'serious fashion campaign', camera: 'three-quarter fashion shot' },
    palette: ['#1B1118', '#F7ECEF', '#8F7A89'],
    cue: 'High contrast, mysterious, very editorial.',
  },
  {
    id: 'pink-catalog',
    title: 'Pink Catalog Clean',
    filter: 'catalog',
    group: 'studio',
    draft: { location: 'Boutique mirror studio', props: 'plain backdrop and garment rack', lighting: 'clean catalog lighting', mood: 'luxury catalog', camera: 'full body portrait' },
    palette: ['#FFF0F7', '#FF8FC0', '#F2C84B'],
    cue: 'Best for seeing fabric, cut, and fit clearly.',
  },
  {
    id: 'gold-rooftop',
    title: 'Golden Rooftop',
    filter: 'editorial',
    group: 'outdoors',
    draft: { location: 'Rooftop at golden hour', props: 'minimal stool and wind movement', lighting: 'golden hour glow', mood: 'confident editorial', camera: 'full body portrait' },
    palette: ['#FFE2A8', '#B88419', '#FF7FB0'],
    cue: 'Warm fashion campaign energy.',
  },
  {
    id: 'silk-glam',
    title: 'Silk Vanity Glam',
    filter: 'glam',
    group: 'indoors',
    draft: { location: 'Silk vanity room', props: 'roses and perfume', lighting: 'warm vanity bulbs', mood: 'romantic soft glam', camera: 'clean trading-card crop' },
    palette: ['#4A1730', '#E9C988', '#FFF3E8'],
    cue: 'Soft, pretty, premium close-detail mood.',
  },
  {
    id: 'neon-arcade',
    title: 'Neon Arcade',
    filter: 'playful',
    group: 'indoors',
    draft: { location: 'Arcade neon booth', props: 'neon sign', lighting: 'pink neon edge light', mood: 'playful candid', camera: 'three-quarter fashion shot' },
    palette: ['#25113A', '#FF5B9B', '#72D8FF'],
    cue: 'Fun color and personality first.',
  },
  {
    id: 'rain-window',
    title: 'Rainy Window',
    filter: 'editorial',
    group: 'indoors',
    draft: { location: 'Rainy apartment window', props: 'soft rug and coffee table', lighting: 'soft window light', mood: 'premium model portfolio', camera: 'mirror selfie editorial' },
    palette: ['#DDE7F1', '#8D3162', '#FFF9FC'],
    cue: 'Quiet, reflective, good for cozy clothes.',
  },
  {
    id: 'downtown-flash',
    title: 'Downtown Flash',
    filter: 'editorial',
    group: 'outdoors',
    draft: { location: 'Downtown sidewalk', props: 'city crosswalk and street lights', lighting: 'hard flash paparazzi look', mood: 'street-style cool', camera: 'street-style candid crop' },
    palette: ['#15151B', '#E8E1D3', '#F35A98'],
    cue: 'Streetwear and going-out looks feel more alive.',
  },
  {
    id: 'greenhouse-soft',
    title: 'Greenhouse Soft',
    filter: 'glam',
    group: 'outdoors',
    draft: { location: 'Garden greenhouse', props: 'fresh flowers and glass panels', lighting: 'overcast outdoor softbox', mood: 'dreamy cozy editorial', camera: 'wide environmental portrait' },
    palette: ['#DDF2DF', '#76A578', '#FF8FC0'],
    cue: 'Pretty natural color for pastels and lace.',
  },
  {
    id: 'coffee-lifestyle',
    title: 'Coffee Shop Fit',
    filter: 'catalog',
    group: 'indoors',
    draft: { location: 'Coffee shop corner', props: 'coffee cup and magazine stack', lighting: 'soft window light', mood: 'fresh commercial lifestyle', camera: 'three-quarter fashion shot' },
    palette: ['#F1D8C4', '#8D4C3B', '#FFF9FC'],
    cue: 'Casual clothes look believable and wearable.',
  },
  {
    id: 'ski-lodge-cozy',
    title: 'Ski Lodge Cozy',
    filter: 'playful',
    group: 'indoors',
    draft: { location: 'Ski lodge', props: 'fireplace glow and knit blanket', lighting: 'warm vanity bulbs', mood: 'dreamy cozy editorial', camera: 'full body portrait' },
    palette: ['#E9ECF2', '#4B5E72', '#E9C988'],
    cue: 'Great for pajamas, sweaters, boots, and winter sets.',
  },
  {
    id: 'yacht-clean',
    title: 'Yacht Deck Clean',
    filter: 'glam',
    group: 'outdoors',
    draft: { location: 'Yacht deck', props: 'white railing and ocean horizon', lighting: 'sunset rim glow', mood: 'luxury catalog', camera: 'full body portrait' },
    palette: ['#EEF8FF', '#4C91C8', '#F2C84B'],
    cue: 'Luxury vacation polish with crisp outfit detail.',
  },
  {
    id: 'chaise-lounge',
    title: 'Chaise Lounge',
    filter: 'glam',
    group: 'indoors',
    draft: { location: 'Linen chaise lounge', props: 'chaise lounge and silk pillows', lighting: 'soft sheer-curtain daylight', mood: 'relaxed lounge glamour', camera: 'reclined lounge editorial' },
    palette: ['#FFF4F8', '#D49BC0', '#B88A2E'],
    cue: 'Reclined catalog lines without losing the face or outfit.',
  },
  {
    id: 'beach-chair',
    title: 'Beach Chair Glow',
    filter: 'editorial',
    group: 'outdoors',
    draft: { location: 'Golden beach chair', props: 'striped beach chair and towel', lighting: 'warm sunset beach flare', mood: 'sunlit swim editorial', camera: 'beach-chair diagonal full body' },
    palette: ['#FFE7B8', '#FF7FAE', '#6FC6E8'],
    cue: 'Best for swim, sandals, thongs, and sunlit lounge shots.',
  },
  {
    id: 'hotel-daybed',
    title: 'Hotel Daybed',
    filter: 'glam',
    group: 'indoors',
    draft: { location: 'Hotel balcony daybed', props: 'gold satin daybed and sheer curtains', lighting: 'golden poolside haze', mood: 'artful catalog confidence', camera: 'seated legs-angled catalog pose' },
    palette: ['#3B1228', '#F4C75E', '#FFEAF2'],
    cue: 'A more expensive-looking seated/reclined setup.',
  },
  {
    id: 'yacht-sunpad',
    title: 'Yacht Sunpad',
    filter: 'glam',
    group: 'outdoors',
    draft: { location: 'Yacht sunpad', props: 'yacht cushions and ocean railing', lighting: 'golden poolside haze', mood: 'sunlit swim editorial', camera: 'over-shoulder rear-fit portrait' },
    palette: ['#F8FBFF', '#297BA8', '#E9C988'],
    cue: 'Polished vacation posing with rear-fit angles available.',
  },
  {
    id: 'silk-sofa',
    title: 'Silk Sofa Studio',
    filter: 'catalog',
    group: 'studio',
    draft: { location: 'Silk sofa studio', props: 'linen sofa and soft throw', lighting: 'glossy social-camera flash', mood: 'playful behind-the-scenes', camera: 'seated legs-angled catalog pose' },
    palette: ['#FFE8F2', '#7A2F57', '#F2C84B'],
    cue: 'Playful social-shot energy while keeping details inspectable.',
  },
];
const POSE_PRESETS: PosePreset[] = [
  {
    label: 'Natural',
    prompt: 'pose override: natural full-body fashion try-on stance, relaxed shoulders, face visible, outfit and accessories clearly shown',
  },
  {
    label: 'Playful',
    prompt: 'pose override: playful full-body pose, bright expression, slight hip shift, one hand near hair, fun candid energy, face visible',
  },
  {
    label: 'Model',
    prompt: 'pose override: premium model portfolio pose, elegant posture, one leg angled, confident expression, editorial full-body framing',
  },
  {
    label: 'Lounge',
    prompt: 'pose override: tasteful reclined lounge editorial pose on a chaise, sofa, or beach chair, S-curve body line, face visible, full outfit readable, no explicit pose',
  },
  {
    label: 'Beach Chair',
    prompt: 'pose override: sunny beach-chair diagonal pose, relaxed social-media confidence, one arm resting back, legs angled, face visible, full body in frame',
  },
  {
    label: 'Mirror',
    prompt: 'pose override: tasteful full-length mirror pose, phone or hand near mirror, face visible, clothing fit and silhouette easy to inspect',
  },
  {
    label: 'Over Shoulder',
    prompt: 'pose override: tasteful over-the-shoulder fashion pose, looking back toward camera, coverage and outfit back details visible, full-body framing',
  },
  {
    label: 'Goofy',
    prompt: 'pose override: goofy cute pose, casual smile, relaxed knees, playful personality while still showing the full outfit clearly',
  },
];
const DEFAULT_SCENE_DRAFT: SceneDraft = {
  location: 'Pink dressing room',
  props: 'vanity mirror',
  lighting: 'soft window light',
  mood: 'premium model portfolio',
  camera: 'full body portrait',
};
const MUSE_VOICE_LABELS: Record<MuseVoice, string> = {
  founder: 'Founder energy',
  romantic: 'Soft romantic',
  bold: 'Bold editorial',
  polished: 'Polished luxury',
  goofy: 'Goofy chaos',
  mysterious: 'Mysterious cool',
};
const MUSE_VOICES = Object.keys(MUSE_VOICE_LABELS) as MuseVoice[];
const MIN_DOLL_AGE = 24;
const DEFAULT_DOLL: DollProfile = {
  id: 'lucy',
  name: 'Lucy',
  age: 24,
  ethnicity: 'not specified',
  skinTone: 'fair',
  hairStyle: 'soft waves',
  hairColor: 'brunette',
  height: 'average height',
  weight: 'soft curvy',
  bodyShape: 'balanced',
  bust: 'medium bust',
  hips: 'curvy hips',
  location: 'Pink Closet',
  voice: 'founder',
  vibe: 'confident athletic fashion muse with natural brunette softness and founder energy',
  face: 'same face and overall likeness as the canonical Lucy reference, natural skin texture, believable proportions, realistic hands and face, consistent facial identity',
  hairLength: 'mid-back length',
  hairTexture: 'soft waves',
  thumbnailUri: LUCY_MODEL_URI,
  inspirationUri: LUCY_MODEL_URI,
};
const MIA_DOLL: DollProfile = {
  ...DEFAULT_DOLL,
  id: 'mia',
  name: 'Mia',
  age: MIN_DOLL_AGE,
  ethnicity: 'White / European',
  skinTone: 'fair',
  hairStyle: 'long curls',
  hairColor: 'pastel pink',
  hairLength: 'mid-back length',
  hairTexture: 'loose curls',
  height: 'petite',
  weight: 'slim',
  bodyShape: 'petite-curvy',
  bust: 'medium bust',
  hips: 'curvy hips',
  location: 'Luxury Hotel',
  vibe: 'soft romantic doll',
  voice: 'romantic',
};
const JADE_DOLL: DollProfile = {
  ...DEFAULT_DOLL,
  id: 'jade',
  name: 'Jade',
  age: MIN_DOLL_AGE,
  ethnicity: 'Black / African American',
  skinTone: 'tan',
  hairStyle: 'sleek bob',
  hairColor: 'black',
  hairLength: 'chin length',
  hairTexture: 'straight',
  height: 'tall',
  weight: 'athletic',
  bodyShape: 'athletic',
  bust: 'full bust',
  hips: 'full hips',
  location: 'Club Setting',
  vibe: 'bold editorial doll',
  voice: 'bold',
};
const STARTER_DOLLS: DollProfile[] = [DEFAULT_DOLL, MIA_DOLL, JADE_DOLL];
const mergeStarterDolls = (savedDolls: DollProfile[]) => {
  const byId = new Map<string, DollProfile>();
  for (const doll of savedDolls) byId.set(doll.id, doll);
  for (const doll of STARTER_DOLLS) {
    if (!byId.has(doll.id)) byId.set(doll.id, doll);
  }
  return Array.from(byId.values());
};
const pickRandom = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)] ?? items[0];
const randomDoll = (index = 1): DollProfile => {
  const name = pickRandom(DOLL_NAME_POOL);
  const suffix = index > 1 ? ` ${index}` : '';
  return {
    ...DEFAULT_DOLL,
    id: `doll-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${name}${suffix}`,
    age: MIN_DOLL_AGE + Math.floor(Math.random() * 18),
    ethnicity: pickRandom(DOLL_ETHNICITIES),
    skinTone: pickRandom(DOLL_SKIN_TONES),
    hairStyle: pickRandom(DOLL_HAIR_STYLES),
    hairColor: pickRandom(DOLL_HAIR_COLORS),
    hairLength: pickRandom(DOLL_HAIR_LENGTHS),
    hairTexture: pickRandom(DOLL_HAIR_TEXTURES),
    height: pickRandom(DOLL_HEIGHTS),
    weight: pickRandom(DOLL_WEIGHTS),
    bodyShape: DEFAULT_DOLL.bodyShape,
    bust: pickRandom(DOLL_BUST),
    hips: pickRandom(DOLL_HIPS),
    location: pickRandom(DOLL_LOCATIONS),
    vibe: pickRandom(DOLL_VIBES),
    voice: pickRandom(MUSE_VOICES),
    createdAt: new Date().toISOString(),
  };
};
type GenController = {
  uri: string | null;
  pending: GeneratedPhoto | null;
  gallery: GeneratedPhoto[];
  loading: boolean;
  error: string | null;
  regenerate: (promptPatch?: string, layer?: 'full' | 'underwear' | 'outerwear' | 'combo', companionDoll?: DollProfile) => Promise<void>;
  savePending: () => void;
  closePending: () => void;
  usePhoto: (photo: GeneratedPhoto) => void;
  deletePhoto: (photo: GeneratedPhoto) => void;
  rerunPhoto: (photo: GeneratedPhoto, promptPatch: string) => Promise<void>;
  generateForDoll: (
    doll: DollProfile,
    targetEquipped: Equipped,
    promptPatch?: string,
    layer?: 'full' | 'underwear' | 'outerwear' | 'combo'
  ) => Promise<GeneratedPhoto | null>;
};

const INITIAL_BARS: Bars = { fame: 24, money: 32, reputation: 44, mental: 38, love: 18 };
const CATALOG_BRA_UNLOCKS = [
  'midnight-silk-bra-balconette',
  'champagne-pearl-bra-demi',
  'crimson-velvet-bra-plunge',
  'lilac-love-letter-bra-bralette',
  'leopard-afterparty-bra-longline',
  'bra-black-lace-balconette',
  'bra-white-cotton-starter',
  'bra-pink-heart-print',
  'bra-red-satin-plunge',
  'bra-emerald-sports',
  'xai-expansion-aqua-sheer-balconette-card',
  'xai-expansion-black-mesh-demi-card',
  'xai-expansion-black-satin-minimal-card',
  'xai-expansion-blue-cloud-triangle-card',
  'xai-expansion-buttercream-ribbed-cami-card',
  'xai-expansion-champagne-pearl-demi-card',
  'xai-expansion-coconut-lace-bralette-card',
  'xai-expansion-denim-blue-cotton-card',
  'xai-expansion-emerald-sports-luxe-card',
  'xai-expansion-gold-foil-triangle-card',
  'xai-expansion-hot-pink-rhinestone-card',
  'xai-expansion-ice-blue-lace-longline-card',
  'xai-expansion-ivory-balconette-lace-card',
  'xai-expansion-lavender-triangle-lace-card',
  'xai-expansion-leopard-lace-plunge-card',
  'xai-expansion-midnight-star-bralette-card',
  'xai-expansion-mint-soft-bralette-card',
  'xai-expansion-opal-sheer-plunge-card',
  'xai-expansion-orange-marigold-softcup-card',
  'xai-expansion-over-the-top-valentine-card',
  'xai-expansion-pink-heart-demi-card',
  'xai-expansion-plum-velvet-bustier-card',
  'xai-expansion-raspberry-mesh-demi-card',
  'xai-expansion-rose-satin-plunge-card',
  'xai-expansion-ruby-cage-balconette-card',
  'xai-expansion-scarlet-corset-longline-card',
  'xai-expansion-teal-peacock-longline-card',
  'xai-expansion-vanilla-red-piping-card',
  'xai-expansion-violet-star-mesh-card',
  'xai-expansion-white-eyelet-cotton-card',
  'xai-vintage-black-noir-balconette-bra-card',
  'xai-vintage-champagne-corset-bustier-bra-card',
  'xai-vintage-cream-eyelet-day-bra-card',
  'xai-vintage-emerald-cabaret-demi-bra-card',
  'xai-vintage-lavender-tea-rose-bralette-card',
  'xai-vintage-mint-pinup-halter-bra-card',
  'xai-vintage-powder-blue-longline-girdle-bra-card',
  'xai-vintage-red-starlet-plunge-bra-card',
  'xai-vintage-rose-ribbon-softcup-bra-card',
  'xai-vintage-vintage-ivory-bullet-bra-card',
];
const CATALOG_PANTY_UNLOCKS = [
  'midnight-silk-panty-thong',
  'champagne-pearl-panty-cheeky',
  'crimson-velvet-panty-string',
  'lilac-love-letter-panty-cheeky',
  'leopard-afterparty-panty-bikini',
  'panty-black-lace-bikini',
  'panty-white-cotton-brief',
  'panty-pink-heart-cheeky',
  'panty-red-satin-string',
  'panty-leopard-mesh-thong',
  'panty-midnight-silk-ripple',
  'panty-champagne-pearl-vanity',
  'panty-crimson-velvet-jewelry-box',
  'panty-rose-quartz-bathtub-edge',
  'panty-leopard-afterparty-clutch',
  'panty-emerald-satin-orchid',
  'panty-ivory-morning-window',
  'panty-black-lace-mirror-tray',
  'panty-lilac-silk-love-letter',
  'panty-silver-moonlit-satin',
  'purple-polka-bow-lace-thong',
  'pink-diagonal-pinstripe-bikini',
  'penguin-icon-cheeky',
  'cherry-picnic-bikini',
  'strawberry-milk-brief',
  'pastel-star-bikini',
  'blue-cloud-bikini',
  'pink-bow-print-classic',
  'daisy-mint-brief',
  'heart-doodle-bikini',
  'item-cherry-picnic-v-cut-card',
  'item-cherry-picnic-v-cut-card-v2',
  'item-lilac-letter-lace-trim-20-card',
  'item-celestial-blue-high-leg-card',
  'item-lemon-gingham-cheeky-card',
  'item-black-cherry-tanga-card',
  'item-pearl-script-bikini-card',
  'item-mint-clover-hipster-card',
  'item-rose-ribbon-v-cut-card',
  'item-aqua-dolphin-sporty-card',
  'item-vanilla-lace-ruffle-card',
  'item-neon-heart-thong-card',
  'item-lavender-butterfly-lace-card',
  'item-scarlet-pin-dot-bikini-card',
  'item-peach-satin-brief-card',
  'item-blueberry-picnic-v-cut-card',
  'item-black-lace-high-waist-card',
  'item-candy-stripe-cheeky-card',
  'item-moon-pearl-tanga-card',
  'item-emerald-bowless-hipster-card',
  'item-white-eyelet-ruffle-card',
  'item-pink-cloud-thong-card',
  'item-gold-star-high-leg-card',
  'xai-item-cloudberry-dream-thong-card',
  'xai-item-daisy-diary-thong-card',
  'xai-item-duckling-bubble-thong-card',
  'xai-item-butterfly-sticker-thong-card',
  'xai-item-moon-milk-thong-card',
  'xai-item-cherry-soda-thong-card',
  'xai-item-mint-checker-thong-card',
  'xai-item-ladybug-luck-thong-card',
  'xai-item-cotton-candy-ribbon-thong-card',
  'xai-item-peach-puppy-thong-card',
  'xai-drop50-tropic-orchid-v-string-card',
  'xai-drop50-hibiscus-lagoon-bikini-card',
  'xai-drop50-banana-leaf-cheeky-card',
  'xai-drop50-papaya-satin-tanga-card',
  'xai-drop50-coconut-lace-hipster-card',
  'xai-drop50-dove-ribbon-brief-card',
  'xai-drop50-bluebell-eyelet-bikini-card',
  'xai-drop50-rosewater-lace-thong-card',
  'xai-drop50-pearl-dot-french-knicker-card',
  'xai-drop50-lavender-macaron-tanga-card',
  'xai-drop50-black-diamond-mesh-thong-card',
  'xai-drop50-scarlet-lacquer-string-card',
  'xai-drop50-midnight-corset-high-waist-card',
  'xai-drop50-champagne-sheer-brazilian-card',
  'xai-drop50-emerald-serpent-v-cut-card',
  'xai-drop50-cotton-candy-gingham-brief-card',
  'xai-drop50-lemon-sorbet-cheeky-card',
  'xai-drop50-strawberry-eyelet-thong-card',
  'xai-drop50-mint-bow-boyshort-card',
  'xai-drop50-peach-chiffon-ruffle-card',
  'xai-drop50-silver-moon-mesh-tanga-card',
  'xai-drop50-pink-champagne-lace-bikini-card',
  'xai-drop50-plum-velvet-cheeky-card',
  'xai-drop50-aqua-glass-thong-card',
  'xai-drop50-white-tiger-blue-lace-card',
  'xai-drop50-gold-foil-v-string-card',
  'xai-drop50-red-bow-dot-tap-panty-card',
  'xai-drop50-black-rose-garter-thong-card',
  'xai-drop50-neon-lime-fishnet-tanga-card',
  'xai-drop50-soft-cloud-hipster-card',
  'xai-drop50-cherry-black-satin-string-card',
  'xai-drop50-dainty-lilac-bikini-card',
  'xai-drop50-opal-sheer-high-leg-card',
  'xai-drop50-brown-sugar-satin-cheeky-card',
  'xai-drop50-ruby-lace-cage-thong-card',
  'xai-drop50-teal-peacock-brazilian-card',
  'xai-drop50-white-pompom-bikini-card',
  'xai-drop50-raspberry-mesh-cheeky-card',
  'xai-drop50-pearl-chain-v-cut-card',
  'xai-drop50-denim-blue-cotton-tanga-card',
  'xai-drop50-pink-leopard-lace-thong-card',
  'xai-drop50-buttercream-pointelle-brief-card',
  'xai-drop50-violet-star-mesh-string-card',
  'xai-drop50-orange-marigold-bikini-card',
  'xai-drop50-ice-blue-lace-high-waist-card',
  'xai-drop50-black-satin-bowless-tanga-card',
  'xai-drop50-pink-rhinestone-cheeky-card',
  'xai-drop50-sea-pearl-boyshort-card',
  'xai-drop50-vanilla-red-piping-thong-card',
  'xai-drop50-over-the-top-valentine-string-card',
  'xai-vintage-black-deco-garter-panty-card',
  'xai-vintage-cream-lace-french-knicker-card',
  'xai-vintage-emerald-fan-brazilian-card',
  'xai-vintage-ivory-high-waist-brief-card',
  'xai-vintage-lavender-cameo-cheeky-card',
  'xai-vintage-mint-ribbon-bikini-card',
  'xai-vintage-peach-honeymoon-tanga-card',
  'xai-vintage-pink-rose-tap-panty-card',
  'xai-vintage-powder-blue-ruffle-bloomer-card',
  'xai-vintage-red-pin-dot-high-leg-card',
];
const CATALOG_HOSIERY_UNLOCKS = [
  'xai-expansion-aqua-mermaid-fishnet-card',
  'xai-expansion-aqua-sheer-anklets-card',
  'xai-expansion-black-bow-anklets-card',
  'xai-expansion-black-heart-backseam-card',
  'xai-expansion-black-lace-tights-card',
  'xai-expansion-black-opaque-tights-card',
  'xai-expansion-black-red-stripe-knee-card',
  'xai-expansion-black-rhinestone-tights-card',
  'xai-expansion-black-sheer-thigh-highs-card',
  'xai-expansion-blue-cloud-slouch-card',
  'xai-expansion-blue-star-knee-socks-card',
  'xai-expansion-burgundy-backseam-stockings-card',
  'xai-expansion-buttercream-slouch-socks-card',
  'xai-expansion-champagne-shimmer-pantyhose-card',
  'xai-expansion-cherry-crew-socks-card',
  'xai-expansion-cream-ribbed-thigh-highs-card',
  'xai-expansion-emerald-satin-bow-thighs-card',
  'xai-expansion-fishnet-stockings-card',
  'xai-expansion-gold-glitter-anklets-card',
  'xai-expansion-green-clover-anklets-card',
  'xai-expansion-hot-pink-opaque-tights-card',
  'xai-expansion-ivory-crochet-crew-card',
  'xai-expansion-ivory-lace-thigh-highs-card',
  'xai-expansion-lavender-ribbon-crew-card',
  'xai-expansion-lavender-sheer-tights-card',
  'xai-expansion-leopard-sheer-tights-card',
  'xai-expansion-mint-cable-knit-socks-card',
  'xai-expansion-navy-star-knee-socks-card',
  'xai-expansion-nude-ultrasheer-pantyhose-card',
  'xai-expansion-orange-floral-crew-card',
  'xai-expansion-pearl-chain-tights-card',
  'xai-expansion-pink-fishnet-tights-card',
  'xai-expansion-pink-heart-crew-socks-card',
  'xai-expansion-pink-polka-pantyhose-card',
  'xai-expansion-pink-satin-garter-stockings-card',
  'xai-expansion-plum-sheer-stockings-card',
  'xai-expansion-polka-dot-tights-card',
  'xai-expansion-rainbow-stripe-crew-card',
  'xai-expansion-red-backseam-pantyhose-card',
  'xai-expansion-red-fishnet-stockings-card',
  'xai-expansion-red-lace-anklets-card',
  'xai-expansion-rose-lace-anklets-card',
  'xai-expansion-silver-lurex-knee-socks-card',
  'xai-expansion-teal-argyle-knee-socks-card',
  'xai-expansion-violet-moon-tights-card',
  'xai-expansion-white-ankle-ruffle-socks-card',
  'xai-expansion-white-bow-thigh-highs-card',
  'xai-expansion-white-knee-socks-blue-bow-card',
  'xai-expansion-white-sheer-floral-tights-card',
  'xai-expansion-white-sheer-pantyhose-card',
  'xai-vintage-black-cuban-heel-stockings-card',
  'xai-vintage-black-lace-anklet-socks-card',
  'xai-vintage-blue-sheer-dot-tights-card',
  'xai-vintage-champagne-glimmer-pantyhose-card',
  'xai-vintage-cream-cable-knee-socks-card',
  'xai-vintage-ivory-lace-top-stockings-card',
  'xai-vintage-lavender-ribbon-knee-socks-card',
  'xai-vintage-pink-ankle-bobby-socks-card',
  'xai-vintage-red-fishnet-seamed-tights-card',
  'xai-vintage-seamed-nude-stockings-card',
];
const CATALOG_ACCESSORY_UNLOCKS = [
  'xai-expansion-ankle-ribbon-bells-card',
  'xai-expansion-black-cat-eye-sunglasses-card',
  'xai-expansion-black-charm-necklace-card',
  'xai-expansion-black-lace-choker-card',
  'xai-expansion-black-lace-gloves-card',
  'xai-expansion-black-patent-clutch-card',
  'xai-expansion-black-ribbon-waist-bow-card',
  'xai-expansion-black-satin-garter-card',
  'xai-expansion-blue-ribbon-choker-card',
  'xai-expansion-butterfly-hairpins-card',
  'xai-expansion-cat-ear-headband-card',
  'xai-expansion-crystal-phone-charm-card',
  'xai-expansion-crystal-tiara-card',
  'xai-expansion-flower-crown-mini-card',
  'xai-expansion-gold-anklet-card',
  'xai-expansion-gold-arm-cuff-card',
  'xai-expansion-gold-body-chain-card',
  'xai-expansion-gold-chain-belt-card',
  'xai-expansion-gold-hoop-earrings-card',
  'xai-expansion-heart-locket-card',
  'xai-expansion-leopard-silk-scarf-card',
  'xai-expansion-pearl-anklet-card',
  'xai-expansion-pearl-belly-chain-card',
  'xai-expansion-pearl-drop-earrings-card',
  'xai-expansion-pearl-hair-comb-card',
  'xai-expansion-pink-bow-hairclip-card',
  'xai-expansion-pink-bunny-ear-headband-card',
  'xai-expansion-pink-fluffy-cuffs-card',
  'xai-expansion-pink-heart-sunglasses-card',
  'xai-expansion-pink-lace-cuffs-card',
  'xai-expansion-pink-makeup-pouch-card',
  'xai-expansion-pink-phone-case-card',
  'xai-expansion-pink-satin-choker-card',
  'xai-expansion-pink-waist-ribbon-card',
  'xai-expansion-red-heart-clutch-card',
  'xai-expansion-red-rhinestone-garter-card',
  'xai-expansion-red-satin-gloves-card',
  'xai-expansion-rhinestone-body-stickers-card',
  'xai-expansion-rose-gold-bracelet-stack-card',
  'xai-expansion-ruby-belly-ring-card',
  'xai-expansion-ruby-heart-necklace-card',
  'xai-expansion-satin-scrunchie-ivory-card',
  'xai-expansion-silk-scarf-rose-card',
  'xai-expansion-silver-belly-ring-card',
  'xai-expansion-silver-chain-belt-card',
  'xai-expansion-silver-star-earrings-card',
  'xai-expansion-silver-waist-pearls-card',
  'xai-expansion-velvet-scrunchie-plum-card',
  'xai-expansion-white-lace-garter-card',
  'xai-expansion-white-satin-gloves-card',
  'xai-vintage-black-velvet-bow-choker-card',
  'xai-vintage-cat-eye-sunglasses-cream-card',
  'xai-vintage-emerald-feather-fan-card',
  'xai-vintage-gold-compact-mirror-card',
  'xai-vintage-ivory-lace-gloves-card',
  'xai-vintage-pearl-vanity-choker-card',
  'xai-vintage-pink-curlers-set-card',
  'xai-vintage-red-satin-hair-scarf-card',
  'xai-vintage-rose-cameo-brooch-card',
  'xai-vintage-white-ribbon-garter-card',
  'xai-pants-tattoos-angel-number-tattoo-sheet-card',
  'xai-pants-tattoos-ankle-star-tattoo-sheet-card',
  'xai-pants-tattoos-butterfly-hip-tattoo-sheet-card',
  'xai-pants-tattoos-cherry-stamp-tattoo-sheet-card',
  'xai-pants-tattoos-lipstick-kiss-tattoo-sheet-card',
  'xai-pants-tattoos-lower-back-bow-tattoo-sheet-card',
  'xai-pants-tattoos-rhinestone-belt-chain-card',
  'xai-pants-tattoos-rose-vine-tattoo-sheet-card',
  'xai-pants-tattoos-tiny-heart-tattoo-sheet-card',
  'xai-pants-tattoos-whale-tail-jeans-accessory-card',
];
const CATALOG_PANTS_UNLOCKS: string[] = [
  'xai-pants-tattoos-black-skinny-jeans-card',
  'xai-pants-tattoos-black-yoga-pants-card',
  'xai-pants-tattoos-broken-in-blue-jeans-card',
  'xai-pants-tattoos-cherry-satin-lounge-shorts-card',
  'xai-pants-tattoos-cream-knit-lounge-pants-card',
  'xai-pants-tattoos-denim-cutoff-shorts-card',
  'xai-pants-tattoos-grey-smile-pajama-pants-card',
  'xai-pants-tattoos-leopard-silk-pajama-pants-card',
  'xai-pants-tattoos-low-rise-light-wash-jeans-card',
  'xai-pants-tattoos-old-grey-pajama-shorts-card',
  'xai-pants-tattoos-pink-cloud-pajama-pants-card',
  'xai-pants-tattoos-pink-flare-yoga-pants-card',
  'xai-pants-tattoos-plaid-sleep-shorts-card',
  'xai-pants-tattoos-white-cropped-jeans-card',
  'xai-hair-clothes-black-flare-yoga-pants-card',
  'xai-hair-clothes-black-lace-maxi-skirt-card',
  'xai-hair-clothes-black-latex-mini-skirt-card',
  'xai-hair-clothes-black-latex-shorts-card',
  'xai-hair-clothes-black-slit-midi-skirt-card',
  'xai-hair-clothes-cream-lace-bloomers-card',
  'xai-hair-clothes-cream-maxi-skirt-card',
  'xai-hair-clothes-denim-micro-skirt-card',
  'xai-hair-clothes-grey-sweat-shorts-card',
  'xai-hair-clothes-leopard-mesh-skirt-card',
  'xai-hair-clothes-low-rise-cargo-pants-card',
  'xai-hair-clothes-pink-micro-mini-skirt-card',
  'xai-hair-clothes-pink-ruffle-mini-skirt-card',
  'xai-hair-clothes-pink-velour-track-pants-card',
  'xai-hair-clothes-pink-yoga-shorts-card',
  'xai-hair-clothes-red-plaid-pleated-skirt-card',
  'xai-hair-clothes-red-satin-boxer-shorts-card',
  'xai-hair-clothes-silver-sequin-mini-skirt-card',
  'xai-hair-clothes-white-pajama-shorts-card',
  'xai-hair-clothes-white-tennis-skirt-card',
  'xai-hair-clothes-y2k-cargo-mini-skirt-card',
];
const CATALOG_HAIR_UNLOCKS: string[] = [
  'xai-hair-clothes-angled-bob-card',
  'xai-hair-clothes-baby-bangs-bob-card',
  'xai-hair-clothes-banana-clip-cascade-card',
  'xai-hair-clothes-bandana-bangs-card',
  'xai-hair-clothes-beach-wet-waves-card',
  'xai-hair-clothes-big-pageant-curls-card',
  'xai-hair-clothes-blunt-lob-card',
  'xai-hair-clothes-bow-stacked-bun-card',
  'xai-hair-clothes-braided-bun-card',
  'xai-hair-clothes-braided-crown-card',
  'xai-hair-clothes-braided-high-pony-card',
  'xai-hair-clothes-bubble-pony-card',
  'xai-hair-clothes-butterfly-layers-card',
  'xai-hair-clothes-claw-clip-twist-card',
  'xai-hair-clothes-cornrow-heart-part-card',
  'xai-hair-clothes-crimped-y2k-card',
  'xai-hair-clothes-curly-bangs-card',
  'xai-hair-clothes-curtain-bang-blowout-card',
  'xai-hair-clothes-defined-ringlet-bob-card',
  'xai-hair-clothes-double-dutch-braids-card',
  'xai-hair-clothes-flower-clip-bob-card',
  'xai-hair-clothes-french-bob-card',
  'xai-hair-clothes-frizz-serum-smooth-card',
  'xai-hair-clothes-glossy-extension-length-card',
  'xai-hair-clothes-goddess-braids-card',
  'xai-hair-clothes-gym-braid-pony-card',
  'xai-hair-clothes-half-up-bow-card',
  'xai-hair-clothes-heart-clip-waves-card',
  'xai-hair-clothes-high-messy-pony-card',
  'xai-hair-clothes-high-pony-swoop-card',
  'xai-hair-clothes-layered-razor-cut-card',
  'xai-hair-clothes-long-box-braids-card',
  'xai-hair-clothes-long-fishtail-braid-card',
  'xai-hair-clothes-long-hime-cut-card',
  'xai-hair-clothes-long-mermaid-waves-card',
  'xai-hair-clothes-long-straight-bangs-card',
  'xai-hair-clothes-long-v-cut-layers-card',
  'xai-hair-clothes-loose-pigtail-braids-card',
  'xai-hair-clothes-loose-top-knot-card',
  'xai-hair-clothes-low-chignon-card',
  'xai-hair-clothes-low-loose-pony-card',
  'xai-hair-clothes-messy-breakup-bun-card',
  'xai-hair-clothes-messy-half-bun-card',
  'xai-hair-clothes-micro-braid-accents-card',
  'xai-hair-clothes-money-piece-waves-card',
  'xai-hair-clothes-natural-curl-cloud-card',
  'xai-hair-clothes-neon-streak-layers-card',
  'xai-hair-clothes-old-hollywood-waves-card',
  'xai-hair-clothes-ombre-long-waves-card',
  'xai-hair-clothes-pearl-pin-waves-card',
  'xai-hair-clothes-retro-beehive-card',
  'xai-hair-clothes-retro-victory-rolls-card',
  'xai-hair-clothes-ribbon-pigtails-card',
  'xai-hair-clothes-romantic-updo-card',
  'xai-hair-clothes-scarf-wrap-updo-card',
  'xai-hair-clothes-shaggy-wolf-cut-card',
  'xai-hair-clothes-short-curly-pixie-card',
  'xai-hair-clothes-short-pixie-sweep-card',
  'xai-hair-clothes-side-braid-ribbon-card',
  'xai-hair-clothes-side-french-braid-card',
  'xai-hair-clothes-side-part-blowout-card',
  'xai-hair-clothes-side-shaved-undercut-card',
  'xai-hair-clothes-silk-press-flip-card',
  'xai-hair-clothes-sleek-low-bun-card',
  'xai-hair-clothes-sleek-middle-part-card',
  'xai-hair-clothes-sleek-top-knot-card',
  'xai-hair-clothes-sleepy-bedhead-card',
  'xai-hair-clothes-soft-afro-puffs-card',
  'xai-hair-clothes-soft-corkscrew-curls-card',
  'xai-hair-clothes-soft-mullet-card',
  'xai-hair-clothes-soft-side-swept-waves-card',
  'xai-hair-clothes-space-buns-card',
  'xai-hair-clothes-spiky-y2k-bun-card',
  'xai-hair-clothes-split-dye-bob-card',
  'xai-hair-clothes-star-clip-straight-card',
  'xai-hair-clothes-tiny-front-braids-card',
  'xai-hair-clothes-waterfall-braid-card',
  'xai-hair-clothes-wavy-lob-bangs-card',
  'xai-hair-clothes-wet-look-slickback-card',
];
const CATALOG_HAIR_COLOR_UNLOCKS: string[] = [
  'xai-hair-clothes-aqua-blue-card',
  'xai-hair-clothes-blue-black-card',
  'xai-hair-clothes-butter-blonde-card',
  'xai-hair-clothes-cherry-cola-card',
  'xai-hair-clothes-chocolate-brown-card',
  'xai-hair-clothes-copper-red-card',
  'xai-hair-clothes-espresso-brunette-card',
  'xai-hair-clothes-honey-bronde-card',
  'xai-hair-clothes-jet-black-card',
  'xai-hair-clothes-lavender-mist-card',
  'xai-hair-clothes-mint-green-card',
  'xai-hair-clothes-pastel-pink-card',
  'xai-hair-clothes-platinum-blonde-card',
  'xai-hair-clothes-raven-purple-card',
  'xai-hair-clothes-rose-gold-card',
  'xai-hair-clothes-silver-fox-card',
  'xai-hair-clothes-strawberry-blonde-card',
  'xai-hair-clothes-sunset-orange-card',
];
const CATALOG_OUTFIT_UNLOCKS: string[] = [
  'xai-hair-clothes-angel-costume-top-card',
  'xai-hair-clothes-black-lace-bodysuit-card',
  'xai-hair-clothes-black-latex-catsuit-card',
  'xai-hair-clothes-black-mesh-long-sleeve-card',
  'xai-hair-clothes-bunny-bodysuit-card',
  'xai-hair-clothes-cowgirl-tie-top-card',
  'xai-hair-clothes-cream-lace-cami-card',
  'xai-hair-clothes-denim-crop-jacket-card',
  'xai-hair-clothes-devil-costume-top-card',
  'xai-hair-clothes-ivory-sheer-peasant-top-card',
  'xai-hair-clothes-latex-black-crop-top-card',
  'xai-hair-clothes-latex-pink-bustier-card',
  'xai-hair-clothes-latex-red-mini-dress-card',
  'xai-hair-clothes-leopard-satin-cami-card',
  'xai-hair-clothes-maid-costume-top-card',
  'xai-hair-clothes-mint-satin-pajama-shirt-card',
  'xai-hair-clothes-oversized-grey-hoodie-card',
  'xai-hair-clothes-pink-ballet-wrap-top-card',
  'xai-hair-clothes-pink-cardigan-crop-card',
  'xai-hair-clothes-pink-cheer-costume-card',
  'xai-hair-clothes-pink-ribbed-tank-card',
  'xai-hair-clothes-red-corset-top-card',
  'xai-hair-clothes-red-plaid-corset-cami-card',
  'xai-hair-clothes-sailor-costume-top-card',
  'xai-hair-clothes-schoolgirl-white-blouse-card',
  'xai-hair-clothes-silver-sequin-tube-top-card',
  'xai-hair-clothes-white-baby-tee-card',
  'xai-hair-clothes-white-button-up-tie-front-card',
  'xai-hair-clothes-white-tennis-polo-card',
  'xai-hair-clothes-witchy-velvet-corset-card',
];
const EVERYDAY_CLOTHING_UNLOCKS: string[] = [
  'soft-white-long-sleeve',
  'pink-zip-hoodie-closed',
  'black-ribbed-turtleneck',
  'buttoned-pink-cardigan',
  'white-lace-trim-cami',
  'denim-jacket-white-tank',
  'high-waist-mom-jeans',
  'low-rise-flare-jeans',
  'pink-cloud-pajama-shorts',
  'black-studio-leggings',
  'ivory-satin-sleep-pants',
  'white-pleated-mini-skirt',
];
const DOLL_STUDIO_UNLOCKS = GLOW_ITEMS.filter(item => item.tags.includes('doll-studio')).map(item => item.id);
const CATALOG_DRAWER_SLOTS: GlowItem['slot'][] = ['bra', 'panty', 'hosiery', 'accessory', 'pants', 'hair', 'hairColor', 'makeup', 'nails', 'outfit', 'shoes', 'swim'];
const STARTER_UNLOCKS = ['smile-sweater', 'bad-fit-whites', ...EVERYDAY_CLOTHING_UNLOCKS, ...DOLL_STUDIO_UNLOCKS, ...CATALOG_BRA_UNLOCKS, ...CATALOG_PANTY_UNLOCKS, ...CATALOG_HOSIERY_UNLOCKS, ...CATALOG_ACCESSORY_UNLOCKS, ...CATALOG_PANTS_UNLOCKS, ...CATALOG_HAIR_UNLOCKS, ...CATALOG_HAIR_COLOR_UNLOCKS, ...CATALOG_OUTFIT_UNLOCKS];

const MAP_LEVELS = [
  {
    id: 'western-basics',
    title: 'Western Basics',
    subtitle: 'Flannel, hats, boots',
    itemId: 'xai-item-cloudberry-dream-thong-card',
  },
  {
    id: 'cow-print-drop',
    title: 'Cow Print Drop',
    subtitle: 'Aviators and buckles',
    itemId: 'xai-item-daisy-diary-thong-card',
  },
  {
    id: 'pearl-snap-studio',
    title: 'Pearl Snap Studio',
    subtitle: 'Bolo ties and fringe',
    itemId: 'xai-item-butterfly-sticker-thong-card',
  },
  {
    id: 'rhinestone-rodeo',
    title: 'Rhinestone Rodeo',
    subtitle: 'Harder glam western run',
    itemId: 'xai-item-cherry-soda-thong-card',
  },
];

const CONTRACT_BACKGROUNDS = [
  {
    id: 'country-awards',
    title: 'Country Awards',
    subtitle: 'Dalton Matthews needs a wardrobe before the red carpet.',
    source: TEMPLATE_STUDIO_REFERENCE,
  },
  {
    id: 'jungle-atelier',
    title: 'Jungle Atelier',
    subtitle: 'Tropical couture contract',
    source: CONTRACT_BACKGROUND_IMAGES.jungle,
  },
  {
    id: 'space-wardrobe',
    title: 'Space Wardrobe',
    subtitle: 'Sci-fi movie costume run',
    source: CONTRACT_BACKGROUND_IMAGES.space,
  },
  {
    id: 'winter-lodge',
    title: 'Winter Lodge',
    subtitle: 'Snow-glam capsule',
    source: CONTRACT_BACKGROUND_IMAGES.winter,
  },
  {
    id: 'neon-rooftop',
    title: 'Neon Rooftop',
    subtitle: 'Night city campaign',
    source: CONTRACT_BACKGROUND_IMAGES.neon,
  },
];

const CLOSET_TABS: { id: ClosetTab; label: string; slots: GlowItem['slot'][] }[] = [
  { id: 'outfit',    label: 'Outfit',     slots: ['outfit', 'pants', 'shoes'] },
  { id: 'underwear', label: 'Under',      slots: ['bra', 'panty'] },
  { id: 'hosiery',   label: 'Hosiery',    slots: ['hosiery'] },
  { id: 'beauty',    label: 'Beauty',     slots: ['hair', 'hairColor', 'makeup', 'nails'] },
  { id: 'extras',    label: 'Extras',     slots: ['accessory'] },
  { id: 'beach',     label: 'Beach',      slots: ['swim'] },
];

function itemContext(item: GlowItem): AppContext | 'shared' {
  const haystack = filterHaystack(item);
  if (
    item.slot === 'bra' ||
    item.slot === 'panty' ||
    /\b(thong|panty|panties|bra|bralette|lingerie|underwear|garter|body chain|belly chain|intimate velvet|boudoir|latex|leather|maid|nurse|micro|mesh|sheer)\b/.test(haystack)
  ) {
    return 'velvet';
  }
  return 'shared';
}

function itemVisibleInContext(item: GlowItem, context: AppContext) {
  const ctx = itemContext(item);
  return context === 'velvet' || ctx !== 'velvet';
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function barLabel(k: GlowBar) {
  return { fame: 'Fame', money: 'Money', reputation: 'Rep', mental: 'Mental', love: 'Love' }[k];
}
function barColor(k: GlowBar, v: number) {
  if (k === 'mental' && v < 25) return C.danger;
  if (k === 'love')   return C.rose;
  if (k === 'fame')   return C.gold;
  if (k === 'money')  return C.mint;
  return C.green;
}
function rarityColor(r: GlowItem['rarity']) {
  return ({ starter: '#A49A96', common: C.mint, uncommon: '#72D8FF', rare: C.blush, epic: '#D7A4FF', legendary: C.gold } as Record<string, string>)[r] ?? C.white;
}
function slotLabel(s: EquipSlot) {
  return ({ storyKey: 'Story Keys', bra: 'Bras', panty: 'Panties', pants: 'Pants', hair: 'Hair', hairColor: 'Hair Color', makeup: 'Makeup', nails: 'Nails', hosiery: 'Hosiery', accessory: 'Accessories', shoes: 'Shoes', outfit: 'Shirts', layer: 'Jackets', swim: 'Beach' } as Record<string, string>)[s]
    ?? s[0].toUpperCase() + s.slice(1);
}
function isClearableSlot(slot: EquipSlot) {
  return slot !== 'bra' && slot !== 'panty' && slot !== 'storyKey';
}
function itemArt(item: GlowItem | null | undefined): ImageSourcePropType | null {
  if (!item) return null;
  return ITEM_ART[item.id] || null;
}

function itemTheme(item: GlowItem | null | undefined) {
  const text = item ? filterHaystack(item) : '';
  if (/jungle|tropic|orchid|hibiscus|banana|lagoon|leaf|emerald/.test(text)) return { bg: '#DFF7EA', ink: '#1E6A4A', accent: '#FF7BAE', motif: '✦' };
  if (/black|midnight|noir|smoky|club|night/.test(text)) return { bg: '#2B1221', ink: '#FFF7FB', accent: '#FF7BAE', motif: '◆' };
  if (/gray|grey|silver|slate|chrome/.test(text)) return { bg: '#EEF1F5', ink: '#445160', accent: '#FF8FB8', motif: '·' };
  if (/brown|tan|khaki|chestnut|camel|cork|cowboy/.test(text)) return { bg: '#F6EADA', ink: '#7A4F24', accent: '#E49C69', motif: '•' };
  if (/red|ruby|crimson|scarlet|cherry/.test(text)) return { bg: '#FFE3E8', ink: '#9D173B', accent: '#FF8CAB', motif: '♡' };
  if (/blue|aqua|teal|sea|ice|denim/.test(text)) return { bg: '#E5F4FF', ink: '#275C8D', accent: '#FF9AC2', motif: '◇' };
  if (/purple|lilac|lavender|violet|plum/.test(text)) return { bg: '#F0E7FF', ink: '#6F3A91', accent: '#FF8FC0', motif: '✧' };
  if (/gold|champagne|pearl|ivory|cream|white/.test(text)) return { bg: '#FFF7EA', ink: '#8D6B22', accent: '#FF9AC2', motif: '•' };
  return { bg: '#FFE3EF', ink: '#8D3162', accent: '#FF6EA8', motif: '·' };
}

function itemSilhouette(item: GlowItem | null | undefined) {
  const slot = item?.slot;
  const text = item ? filterHaystack(item) : '';
  if (slot === 'bra') return '⌒⌒';
  if (slot === 'panty') return text.includes('thong') || text.includes('string') ? 'V' : '◡';
  if (slot === 'hosiery') return '||';
  if (slot === 'pants') return text.includes('skirt') ? '∩' : '∥';
  if (slot === 'hair') return '〰';
  if (slot === 'hairColor') return '●';
  if (slot === 'makeup') return '✿';
  if (slot === 'nails') return '▱';
  if (slot === 'shoes') return '⌣';
  if (slot === 'swim') return text.includes('one-piece') ? '1PC' : 'BIKINI';
  if (text.includes('sundress') || text.includes('dress')) return 'DRESS';
  if (text.includes('uniform')) return 'UNIFORM';
  if (text.includes('jacket') || text.includes('hoodie') || text.includes('sweater')) return 'LAYER';
  if (text.includes('glasses')) return '∞';
  if (slot === 'outfit') return 'TOP';
  return 'ITEM';
}

function itemKindLabel(item: GlowItem | null | undefined) {
  const text = item ? filterHaystack(item) : '';
  if (!item) return 'Item';
  if (item.slot === 'outfit' && (text.includes('sundress') || text.includes('dress'))) return 'Dresses';
  if (item.slot === 'outfit' && text.includes('uniform')) return text.includes('dress') ? 'Dresses' : 'Uniforms';
  if (item.slot === 'outfit' && (text.includes('jacket') || text.includes('hoodie') || text.includes('sweater') || text.includes('coat'))) return 'Layers';
  if (item.slot === 'outfit') return 'Tops';
  if (item.slot === 'swim' && text.includes('one-piece')) return 'One-piece';
  return slotLabel(item.slot);
}

function itemPattern(item: GlowItem) {
  const text = filterHaystack(item);
  if (/stripe|striped|pinstripe|plaid|gingham|checker/.test(text)) return 'stripe';
  if (/dot|polka|star|heart|snowflake|graphic|band|varsity/.test(text)) return 'spot';
  if (/lace|eyelet|floral|hibiscus|leopard|zebra|animal|tropical/.test(text)) return 'motif';
  if (/satin|velour|silk|latex|leather|vinyl|chrome|sequin|glossy|metallic/.test(text)) return 'shine';
  return 'plain';
}

function GarmentPattern({ item, theme, compact = false }: { item: GlowItem; theme: ReturnType<typeof itemTheme>; compact?: boolean }) {
  const pattern = itemPattern(item);
  if (pattern === 'plain') return null;
  const marks = Array.from({ length: compact ? 4 : 7 }, (_, i) => i);
  if (pattern === 'stripe') {
    return (
      <View pointerEvents="none" style={s.garmentPatternLayer}>
        {marks.map(i => (
          <View key={i} style={[s.garmentStripe, { backgroundColor: theme.ink, top: `${12 + i * 12}%` }]} />
        ))}
      </View>
    );
  }
  if (pattern === 'shine') {
    return (
      <View pointerEvents="none" style={s.garmentPatternLayer}>
        <View style={[s.garmentShineSlash, { backgroundColor: theme.accent }]} />
        <View style={[s.garmentShineSlash, s.garmentShineSlashSmall, { backgroundColor: theme.ink }]} />
      </View>
    );
  }
  return (
    <View pointerEvents="none" style={s.garmentPatternLayer}>
      {marks.map(i => (
        <Text key={i} style={[s.garmentMotifMark, { color: theme.ink, left: `${10 + ((i * 23) % 72)}%`, top: `${12 + ((i * 31) % 68)}%` }]}>
          {pattern === 'motif' ? theme.motif : '•'}
        </Text>
      ))}
    </View>
  );
}

function GarmentSketch({ item, theme }: { item: GlowItem; theme: ReturnType<typeof itemTheme> }) {
  const text = filterHaystack(item);
  const isJacket = /jacket|coat|hoodie|sweater|cardigan|puffer|trench|flannel/.test(text);
  const isDress = /dress|sundress|uniform/.test(text);
  const isPants = item.slot === 'pants' && !/skirt/.test(text);
  const isSkirt = item.slot === 'pants' && /skirt/.test(text);
  const trim = { borderColor: theme.accent, backgroundColor: `${theme.accent}24` };
  const ink = { backgroundColor: theme.ink };
  if (isPants) {
    return (
      <View style={s.garmentSketch}>
        <View style={[s.garmentWaist, ink]} />
        <View style={s.garmentPantsLegs}>
          <View style={[s.garmentPantLeg, trim]}><GarmentPattern item={item} theme={theme} compact /></View>
          <View style={[s.garmentPantLeg, trim]}><GarmentPattern item={item} theme={theme} compact /></View>
        </View>
      </View>
    );
  }
  if (isSkirt) {
    return (
      <View style={s.garmentSketch}>
        <View style={[s.garmentWaist, ink]} />
        <View style={[s.garmentSkirt, trim]}><GarmentPattern item={item} theme={theme} /></View>
      </View>
    );
  }
  if (isDress) {
    return (
      <View style={s.garmentSketch}>
        <View style={[s.garmentDressTop, trim]}><GarmentPattern item={item} theme={theme} compact /></View>
        <View style={[s.garmentDressBottom, trim]}><GarmentPattern item={item} theme={theme} /></View>
      </View>
    );
  }
  if (isJacket) {
    return (
      <View style={s.garmentSketch}>
        <View style={s.garmentJacketRow}>
          <View style={[s.garmentSleeve, trim]} />
          <View style={[s.garmentJacketBody, trim]}>
            <View style={[s.garmentCollar, ink]} />
            <View style={[s.garmentPlacket, ink]} />
            <GarmentPattern item={item} theme={theme} compact />
          </View>
          <View style={[s.garmentSleeve, trim]} />
        </View>
      </View>
    );
  }
  return (
    <View style={s.garmentSketch}>
      <View style={[s.garmentTop, trim]}>
        <View style={[s.garmentCollar, ink]} />
        <GarmentPattern item={item} theme={theme} />
      </View>
    </View>
  );
}

function ShoeSketch({ item, theme }: { item: GlowItem; theme: ReturnType<typeof itemTheme> }) {
  const text = filterHaystack(item);
  const isBoot = /boot/.test(text);
  const isHeel = /heel|mule/.test(text);
  const isSandal = /sandal|flip flop|slide/.test(text);
  return (
    <View style={s.shoeSketch}>
      {[0, 1].map(i => (
        <View key={i} style={[
          isBoot ? s.shoeBoot : s.shoeLow,
          { borderColor: theme.accent, backgroundColor: `${theme.accent}28` },
          i === 1 && s.shoeSecond,
        ]}>
          <View style={[s.shoeSole, { backgroundColor: theme.ink }]} />
          {isHeel ? <View style={[s.shoeHeel, { backgroundColor: theme.ink }]} /> : null}
          {isSandal ? <View style={[s.shoeStrap, { backgroundColor: theme.ink }]} /> : null}
        </View>
      ))}
    </View>
  );
}

function shouldPromptBaseLayerClear(item: GlowItem) {
  const text = filterHaystack(item);
  return (
    (item.slot === 'swim' && (text.includes('one-piece') || text.includes('swimsuit'))) ||
    (item.slot === 'outfit' && (text.includes('catsuit') || text.includes('bodysuit') || text.includes('full-attire')))
  );
}

function ThemedItemArt({ item, style }: { item: GlowItem; style?: any }) {
  const theme = itemTheme(item);
  const dots = Array.from({ length: 18 }, (_, i) => i);
  const shape = itemSilhouette(item);
  return (
    <View style={[s.themedArt, { backgroundColor: theme.bg }, style]}>
      <View style={[s.themedArtLace, { borderColor: theme.accent }]} />
      <View style={s.themedArtDots}>
        {dots.map(i => (
          <Text key={i} style={[s.themedArtDot, { color: theme.accent, left: `${(i * 17) % 92}%`, top: `${(i * 29) % 90}%` }]}>
            {theme.motif}
          </Text>
        ))}
      </View>
      <View style={[s.themedProductFrame, { borderColor: theme.accent, backgroundColor: `${theme.accent}22` }]}>
        <View style={[s.themedProductHanger, { backgroundColor: theme.ink }]} />
        {['outfit', 'pants'].includes(item.slot) ? (
          <GarmentSketch item={item} theme={theme} />
        ) : item.slot === 'shoes' ? (
          <ShoeSketch item={item} theme={theme} />
        ) : (
          <Text style={[s.themedArtShape, { color: theme.ink }]}>{shape}</Text>
        )}
        <View style={[s.themedProductShine, { backgroundColor: theme.accent }]} />
      </View>
      <Text style={[s.themedArtName, { color: theme.ink }]} numberOfLines={2}>{item.name}</Text>
      <Text style={[s.themedArtSlot, { color: theme.ink }]}>{itemKindLabel(item)}</Text>
    </View>
  );
}

function slotIconName(slot: EquipSlot): keyof typeof Ionicons.glyphMap {
  return ({
    bra: 'heart-outline',
    panty: 'diamond-outline',
    hosiery: 'footsteps-outline',
    accessory: 'sparkles-outline',
    pants: 'body-outline',
    hair: 'cut-outline',
    hairColor: 'color-palette-outline',
    makeup: 'color-wand-outline',
    nails: 'hand-left-outline',
    outfit: 'shirt-outline',
    layer: 'layers-outline',
    shoes: 'walk-outline',
    swim: 'water-outline',
    storyKey: 'key-outline',
  } as Partial<Record<EquipSlot, keyof typeof Ionicons.glyphMap>>)[slot] ?? 'sparkles-outline';
}

function SlotCategoryArt({ slot, active }: { slot: EquipSlot; active?: boolean }) {
  const seed = slotLabel(slot).toLowerCase();
  const theme =
    /bra|pant|swim/.test(seed) ? { bg: '#FFE3EF', ink: '#8D3162', accent: '#FF7FB0', motif: '·' }
      : /hair|makeup|nail/.test(seed) ? { bg: '#FFF0F7', ink: '#9B2F66', accent: '#F2C84B', motif: '✦' }
        : /shoe|pant|cloth|outfit/.test(seed) ? { bg: '#FFF7EA', ink: '#6E4520', accent: '#FF9AC2', motif: '◇' }
          : { bg: '#F0E7FF', ink: '#6F3A91', accent: '#FF8FC0', motif: '✧' };
  const dots = Array.from({ length: 12 }, (_, i) => i);
  return (
    <View style={[s.slotCategoryArt, { backgroundColor: theme.bg }, active && s.slotCategoryArtOn]}>
      <View style={[s.slotCategoryLace, { borderColor: theme.accent }]} />
      {dots.map(i => (
        <Text key={i} style={[s.slotCategoryDot, { color: theme.accent, left: `${(i * 23) % 92}%`, top: `${(i * 31) % 88}%` }]}>
          {theme.motif}
        </Text>
      ))}
      <View style={[s.slotCategoryMedallion, { backgroundColor: `${theme.accent}30`, borderColor: theme.accent }]}>
        <Ionicons name={slotIconName(slot)} size={22} color={theme.ink} />
      </View>
    </View>
  );
}

function CollectionThumbnail({ name, description, items, large = false }: { name: string; description: string; items: GlowItem[]; large?: boolean }) {
  const theme = itemTheme(items[0]);
  const previewItems = items.slice(0, large ? 5 : 3);
  return (
    <View style={[s.collectionThumb, large && s.collectionThumbLarge, { backgroundColor: theme.bg }]}>
      <View style={[s.themedArtLace, { borderColor: theme.accent }]} />
      <View style={s.collectionPatternRow}>
        {previewItems.map(item => (
          <View key={item.id} style={[s.collectionMiniItem, { borderColor: itemTheme(item).accent }]}>
            <Text style={[s.collectionMiniShape, { color: itemTheme(item).ink }]}>{itemSilhouette(item)}</Text>
          </View>
        ))}
      </View>
      <Text style={[s.collectionThumbName, { color: theme.ink }]} numberOfLines={2}>{name}</Text>
      <Text style={[s.collectionThumbDesc, { color: theme.ink }]} numberOfLines={large ? 3 : 2}>{description}</Text>
    </View>
  );
}

function CollectionLab({
  visible,
  onClose,
  onAddCollection,
}: {
  visible: boolean;
  onClose: () => void;
  onAddCollection: (draft: CollectionDraft) => void;
}) {
  const [name, setName] = useState('Steamy Jungle');
  const [description, setDescription] = useState('Tropical and nature type themes with orchids, glossy leaves, rain beads, vine lace, and a premium after-rain boutique feel.');
  const [draft, setDraft] = useState<CollectionDraft>(() => buildCollectionDraft('Steamy Jungle', 'Tropical and nature type themes with orchids, glossy leaves, rain beads, vine lace, and a premium after-rain boutique feel.'));

  const preview = () => setDraft(buildCollectionDraft(name, description));
  const add = () => {
    const latestDraft = buildCollectionDraft(name, description);
    setDraft(latestDraft);
    onAddCollection(latestDraft);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.filterModalOverlay}>
        <Pressable style={s.filterModalBackdrop} onPress={onClose} />
        <View style={s.collectionLabCard}>
          <View style={s.filterModalHeader}>
            <View>
              <Text style={s.catalogEyebrow}>Collection Lab</Text>
              <Text style={s.filterModalTitle}>Build a DLC-style drop</Text>
            </View>
            <Pressable style={s.photoRevealClose} onPress={onClose}>
              <Ionicons name="close" size={20} color="#8D3162" />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.collectionLabBody}>
            <Text style={s.filterGroupLabel}>Collection name</Text>
            <TextInput value={name} onChangeText={setName} style={s.collectionInput} placeholder="Steamy Jungle" placeholderTextColor="#B36B91" />
            <Text style={s.filterGroupLabel}>Description</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              style={[s.collectionInput, s.collectionTextArea]}
              multiline
              placeholder="Tropical, nature, silky, wild lace..."
              placeholderTextColor="#B36B91"
            />
            <Pressable style={({ pressed }) => [s.collectionPreviewBtn, pressed && s.pressed]} onPress={preview}>
              <Ionicons name="sparkles" size={14} color="#FFF9FC" />
              <Text style={s.collectionPreviewBtnTxt}>Preview 5-item drop</Text>
            </Pressable>
            <CollectionThumbnail name={draft.name} description={draft.description} items={draft.items} large />
            <View style={s.collectionPreviewGrid}>
              {draft.items.map(item => (
                <View key={item.id} style={s.collectionPreviewItem}>
                  <ThemedItemArt item={item} style={s.collectionPreviewArt} />
                  <Text style={s.collectionPreviewName} numberOfLines={2}>{item.name}</Text>
                  <Text style={s.collectionPreviewMeta}>{slotLabel(item.slot)} · {item.rarity}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
          <View style={s.filterModalFooter}>
            <Pressable style={({ pressed }) => [s.filterResetBtn, pressed && s.pressed]} onPress={onClose}>
              <Text style={s.filterResetTxt}>Cancel</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [s.filterApplyBtn, pressed && s.pressed]} onPress={add}>
              <Text style={s.filterApplyTxt}>Add Collection</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function SetUnlockModal({
  collection,
  items,
  onClose,
}: {
  collection: CustomCollection | null;
  items: GlowItem[];
  onClose: () => void;
}) {
  if (!collection) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.unlockOverlay}>
        <View style={s.unlockBackdrop} />
        <View style={s.unlockCard}>
          <Text style={s.unlockEyebrow}>Set Unlocked</Text>
          <CollectionThumbnail name={collection.name} description={collection.description} items={items} large />
          <Text style={s.unlockName}>{collection.name}</Text>
          <Text style={s.unlockFlavor}>{collection.theme || collection.description}</Text>
          <View style={s.unlockBoostPill}>
            <Text style={s.unlockBoostTxt}>{items.length} pieces added to the closet</Text>
          </View>
          <View style={s.unlockBtns}>
            <Pressable style={s.unlockBtnPrimary} onPress={onClose}>
              <Text style={s.unlockBtnPrimaryTxt}>Open Closet</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function GiftDropModal({
  visible,
  items,
  onOpen,
  onLater,
}: {
  visible: boolean;
  items: GlowItem[];
  onOpen: () => void;
  onLater: () => void;
}) {
  const [stage, setStage] = useState<'sealed' | 'opening' | 'revealing'>('sealed');
  const [index, setIndex] = useState(0);
  const [revealItems, setRevealItems] = useState<GlowItem[]>([]);
  const packAnim = useRef(new Animated.Value(0)).current;
  const revealAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible || !items.length) return;
    const shuffled = items
      .map((item, order) => ({ item, order, roll: Math.random() }))
      .sort((a, b) => (a.roll === b.roll ? a.order - b.order : a.roll - b.roll))
      .map(entry => entry.item);
    setRevealItems(shuffled);
    setStage('sealed');
    setIndex(0);
    packAnim.setValue(0);
    revealAnim.setValue(0);
    glowAnim.setValue(0);
  }, [visible, items.length, packAnim, revealAnim, glowAnim]);

  useEffect(() => {
    if (stage !== 'opening') return;
    packAnim.setValue(0);
    Animated.timing(packAnim, {
      toValue: 1,
      duration: 900,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setStage('revealing');
    });
  }, [stage, packAnim]);

  useEffect(() => {
    if (stage !== 'revealing') return;
    revealAnim.setValue(0);
    Animated.spring(revealAnim, {
      toValue: 1,
      friction: 7,
      tension: 92,
      useNativeDriver: true,
    }).start();
  }, [stage, index, revealAnim]);

  useEffect(() => {
    if (!visible || (stage !== 'opening' && stage !== 'revealing')) return;
    glowAnim.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 760, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0, duration: 760, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [visible, stage, glowAnim]);

  if (!visible || !items.length) return null;

  const revealDeck = revealItems.length ? revealItems : items;
  const current = (revealDeck[index] ?? items[index] ?? items[0]) as GlowItem;
  const currentArt = itemArt(current);
  const isLast = index >= revealDeck.length - 1;
  const revealedCount = stage === 'revealing' ? index + 1 : 0;
  const counts = [
    ['Match sets', items.filter(item => item.slot === 'bra' || item.slot === 'panty').length],
    ['Clothes', items.filter(item => item.slot === 'outfit' || item.slot === 'pants').length],
    ['Details', items.filter(item => ['shoes', 'hosiery', 'accessory', 'swim', 'makeup', 'nails'].includes(item.slot)).length],
  ].filter(([, count]) => count);
  const packRotate = packAnim.interpolate({
    inputRange: [0, 0.18, 0.35, 0.55, 0.78, 1],
    outputRange: ['0deg', '-8deg', '8deg', '-5deg', '4deg', '0deg'],
  });
  const packScale = packAnim.interpolate({
    inputRange: [0, 0.62, 1],
    outputRange: [1, 1.1, 0.82],
  });
  const packLift = packAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -26],
  });
  const flashOpacity = packAnim.interpolate({
    inputRange: [0, 0.58, 0.78, 1],
    outputRange: [0, 0, 0.95, 0.2],
  });
  const revealScale = revealAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.72, 1],
  });
  const revealLift = revealAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [28, 0],
  });
  const glowOpacity = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.32, 0.82],
  });
  const nextReveal = () => {
    if (isLast) {
      onOpen();
      return;
    }
    setIndex(i => Math.min(i + 1, revealDeck.length - 1));
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onLater}>
      <View style={s.unlockOverlay}>
        <View style={s.unlockBackdrop} />
        <View style={[s.unlockCard, s.lootCard]}>
          <View style={s.lootTopRow}>
            <View style={s.lootTopCopy}>
              <Text style={s.unlockEyebrow}>Prize Pack Arrived</Text>
              <Text style={s.lootTitle}>Retail Pilot Drop</Text>
              <Text style={s.lootSub}>
                Open the pack and reveal each generated closet card one pull at a time.
              </Text>
            </View>
            <Pressable style={({ pressed }) => [s.lootCloseBtn, pressed && s.pressed]} onPress={onLater}>
              <Ionicons name="close" size={24} color={C.pale} />
            </Pressable>
          </View>

          <View style={s.lootStage}>
            <Animated.View style={[s.lootGlow, { opacity: glowOpacity }]} />
            <Animated.View style={[s.lootFlash, { opacity: flashOpacity }]} />
            {stage === 'sealed' || stage === 'opening' ? (
              <Animated.View
                style={[
                  s.lootPack,
                  {
                    transform: [
                      { translateY: packLift },
                      { rotate: packRotate },
                      { scale: packScale },
                    ],
                  },
                ]}
              >
                <View style={s.lootPackLip} />
                <View style={s.lootPackSeal}>
                  <Ionicons name="gift" size={42} color={C.black} />
                </View>
                <Text style={s.lootPackCount}>{items.length}</Text>
                <Text style={s.lootPackLabel}>Mystery Cards</Text>
                <View style={s.lootPackStripe} />
              </Animated.View>
            ) : (
              <Animated.View
                style={[
                  s.lootRevealCard,
                  {
                    borderColor: rarityColor(current.rarity),
                    opacity: revealAnim,
                    transform: [{ translateY: revealLift }, { scale: revealScale }],
                  },
                ]}
              >
                <View style={[s.lootRarityBand, { backgroundColor: rarityColor(current.rarity) }]}>
                  <Text style={s.lootRarityTxt}>{current.rarity} pull</Text>
                  <Text style={s.lootProgressTxt}>{index + 1}/{revealDeck.length}</Text>
                </View>
                <View style={s.lootItemImageFrame}>
                  {currentArt ? (
                    <Image source={currentArt} style={s.lootItemImage} />
                  ) : (
                    <ThemedItemArt item={current} style={s.lootItemImage} />
                  )}
                </View>
                <Text style={s.lootItemSlot}>{slotLabel(current.slot)}</Text>
                <Text style={s.lootItemName} numberOfLines={2}>{current.name}</Text>
                <View style={s.lootBoostPill}>
                  <Ionicons name={slotIconName(current.slot)} size={15} color={C.black} />
                  <Text style={s.lootBoostTxt}>{current.boostLabel || 'Fresh closet pull'}</Text>
                </View>
              </Animated.View>
            )}
            <View style={s.lootSparkRow}>
              {['✦', '◆', '✧', '✦', '◆'].map((spark, i) => (
                <Text key={`${spark}-${i}`} style={[s.lootSpark, { opacity: stage === 'sealed' ? 0.26 : 0.72 }]}>
                  {spark}
                </Text>
              ))}
            </View>
          </View>

          <View style={s.lootMeter}>
            <View style={[s.lootMeterFill, { width: `${Math.max(4, (revealedCount / items.length) * 100)}%` }]} />
          </View>
          <View style={s.giftCountRow}>
            {counts.map(([label, count]) => (
              <View key={label} style={s.giftCountPill}>
                <Text style={s.giftCountNum}>{count}</Text>
                <Text style={s.giftCountLabel}>{label}</Text>
              </View>
            ))}
          </View>
          <View style={s.unlockBtns}>
            <Pressable style={s.unlockBtnSecondary} onPress={stage === 'sealed' ? onLater : onOpen}>
              <Text style={s.unlockBtnSecondaryTxt}>{stage === 'sealed' ? 'Later' : 'Claim All'}</Text>
            </Pressable>
            <Pressable
              style={[s.unlockBtnPrimary, stage === 'opening' && s.lootBtnDisabled]}
              disabled={stage === 'opening'}
              onPress={stage === 'sealed' ? () => setStage('opening') : nextReveal}
            >
              <Text style={s.unlockBtnPrimaryTxt}>
                {stage === 'sealed' ? 'Open Pack' : stage === 'opening' ? 'Opening...' : isLast ? 'Add To Closet' : 'Reveal Next'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function VelvetBoutiqueBag() {
  return (
    <View style={s.velvetBagWrap}>
      <View style={s.velvetBagHandle} />
      <View style={s.velvetBagBody}>
        <View style={s.velvetBagSheen} />
        <View style={s.velvetBagRibbon}>
          <View style={s.velvetBagRibbonWing} />
          <View style={s.velvetBagRibbonKnot} />
          <View style={s.velvetBagRibbonWing} />
        </View>
        <Text style={s.velvetBagInitials}>IV</Text>
      </View>
      <Text style={s.velvetBagLabel}>Boutique Bag</Text>
    </View>
  );
}

function filterHaystack(item: GlowItem) {
  return [
    item.id,
    item.name,
    item.collection,
    item.flavor,
    item.boostLabel,
    ...item.tags,
    ...item.addPrompt,
  ].join(' ').toLowerCase();
}

function isOuterLayerItem(item: GlowItem) {
  if (item.slot !== 'outfit') return false;
  const text = filterHaystack(item);
  if (item.tags.includes('full-attire') || item.tags.includes('top-layer')) return false;
  if (/\b(dress|sundress|gown|romper|jumpsuit|catsuit|bodysuit|uniform|costume|swimsuit|one-piece|lingerie kit|full attire|full-attire)\b/.test(text)) return false;
  return /\b(jacket|shacket|coat|trench|puffer|raincoat|blazer|cardigan|hoodie|zip hoodie|sweatshirt|flannel|overshirt|robe|kimono|outer layer|layering piece)\b/.test(text);
}

function isUnderLayerTopItem(item: GlowItem) {
  if (item.slot !== 'outfit' || isOuterLayerItem(item)) return false;
  const text = filterHaystack(item);
  if (item.tags.includes('full-attire') || item.tags.includes('top-layer')) return false;
  if (/\b(dress|sundress|gown|romper|jumpsuit|catsuit|bodysuit|uniform|costume|swimsuit|one-piece|lingerie kit|full attire|full-attire)\b/.test(text)) return false;
  return /\b(shirt|tee|t-shirt|top|tank|cami|camisole|blouse|button-up|button up|polo|henley|thermal|tube top|crop|cropped|corset|bustier)\b/.test(text);
}

function equipSlotForItem(item: GlowItem): EquipSlot {
  return isOuterLayerItem(item) ? 'layer' : item.slot;
}

const PANTY_ONLY_FILTER_IDS = new Set(['thong', 'string', 'bikini', 'cheeky', 'tanga', 'brief', 'high', 'hipster', 'boyshort', 'brazilian', 'ruffle']);
const BRA_ONLY_FILTER_IDS = new Set(['bra', 'bralette', 'plunge', 'longline', 'sport']);
type CatalogFilterScope = EquipSlot | 'underwear';

function matchesCatalogFilter(
  item: GlowItem,
  typeId: string,
  colorId: string,
  favoriteIds: string[] = [],
  scope?: CatalogFilterScope,
) {
  const haystack = filterHaystack(item);
  if (typeId === 'favorites' && !favoriteIds.includes(item.id)) return false;
  if (scope === 'underwear' && PANTY_ONLY_FILTER_IDS.has(typeId) && item.slot !== 'panty') return false;
  if (scope === 'underwear' && BRA_ONLY_FILTER_IDS.has(typeId) && item.slot !== 'bra') return false;
  const type = CATALOG_TYPE_FILTERS.find(filter => filter.id === typeId);
  const color = CATALOG_COLOR_FILTERS.find(filter => filter.id === colorId);
  const typeOk = typeId === 'favorites' || !type?.tokens.length || type.tokens.some(token => haystack.includes(token));
  const colorOk = !color?.tokens.length || color.tokens.some(token => haystack.includes(token));
  return typeOk && colorOk;
}

function typeFiltersForSlot(slot: EquipSlot) {
  const ids = FILTER_IDS_BY_SLOT[slot] ?? ['all'];
  return ids
    .map(id => CATALOG_TYPE_FILTERS.find(filter => filter.id === id))
    .filter(Boolean) as typeof CATALOG_TYPE_FILTERS;
}

function collectionTheme(description: string) {
  const text = description.toLowerCase();
  if (/jungle|tropic|rain|leaf|orchid|fern|animal|nature/.test(text)) {
    return {
      title: 'greenhouse heat, glossy leaves, orchid silk, rain beads, wild lace',
      palette: ['emerald', 'orchid pink', 'banana cream', 'black vine'],
      motifs: ['orchid', 'fern', 'vine', 'tiger stripe', 'rain pearl'],
    };
  }
  if (/valentine|heart|love|date/.test(text)) {
    return {
      title: 'heart-box satin, rose ribbon, date-night gloss, soft pearl lace',
      palette: ['rose', 'scarlet', 'cream', 'champagne'],
      motifs: ['heart', 'ribbon', 'lip print', 'pearl dot', 'love note'],
    };
  }
  if (/night|club|black|noir|velvet/.test(text)) {
    return {
      title: 'black velvet, neon blush, mirror tray shine, after-hours lace',
      palette: ['black', 'plum', 'hot pink', 'silver'],
      motifs: ['star', 'diamond', 'mirror flash', 'lace web', 'chrome bow'],
    };
  }
  return {
    title: 'pink boutique satin, tiny bows, lace trim, collectible drawer styling',
    palette: ['pink', 'white', 'lilac', 'pearl'],
    motifs: ['bow', 'polka dot', 'daisy', 'ribbon', 'tiny star'],
  };
}

function buildCollectionDraft(nameRaw: string, descriptionRaw: string): CollectionDraft {
  const name = nameRaw.trim() || 'Steamy Jungle';
  const description = descriptionRaw.trim() || 'Tropical and nature themed bra and panty capsule with glossy leaves, orchids, and wild lace.';
  const slug = slugifyText(name);
  const theme = collectionTheme(`${name} ${description}`);
  const specs = [
    { suffix: 'orchid-triangle-bra', slot: 'bra' as const, name: 'Orchid Triangle Bra', cut: 'triangle bikini-top bra', color: theme.palette[1], motif: theme.motifs[0] },
    { suffix: 'rainleaf-demi-bra', slot: 'bra' as const, name: 'Rainleaf Demi Bra', cut: 'soft demi bra', color: theme.palette[0], motif: theme.motifs[2] },
    { suffix: 'canopy-v-bikini', slot: 'panty' as const, name: 'Canopy V Bikini', cut: 'V-cut bikini bottom', color: theme.palette[0], motif: theme.motifs[1] },
    { suffix: 'wild-lace-tanga', slot: 'panty' as const, name: 'Wild Lace Tanga', cut: 'tanga bikini bottom', color: theme.palette[3], motif: theme.motifs[3] },
    { suffix: 'sunmist-cheeky', slot: 'panty' as const, name: 'Sunmist Cheeky', cut: 'cheeky bikini bottom', color: theme.palette[2], motif: theme.motifs[4] },
  ];
  const items: GlowItem[] = specs.map((spec, index) => ({
    id: `custom-${slug}-${spec.suffix}`,
    name: `${name} ${spec.name}`,
    slot: spec.slot,
    rarity: index === 3 ? 'rare' : index === 4 ? 'epic' : 'uncommon',
    requiresLevel: 1,
    collection: name,
    flavor: `${spec.cut} from ${name}: ${description}`,
    boostLabel: index === 4 ? 'Collection finale +7' : 'Collection style +5',
    tags: ['custom-collection', 'catalog-card', slug, spec.slot, spec.color, spec.motif, ...description.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).slice(0, 12)],
    addPrompt: [
      `${spec.color} ${spec.cut} with ${spec.motif} pattern`,
      `${theme.title}, premium Cotton Club product-card styling`,
      'pattern, cut, lace trim, fabric shine, and color clearly visible',
    ],
    removePrompt: ['wrong collection item', 'wrong pattern', 'wrong cut'],
    negativePrompt: ['cartoon', 'cheap costume', 'text watermark', 'wrong item'],
    poseHint: 'tasteful adult fashion photoshoot, full body, selected collection garment clearly visible',
    poseWeight: 6,
    boosts: index === 4 ? { fame: 5, love: 2 } : { fame: 3, reputation: 2 },
    unlocksCards: [`custom-${slug}-drop-post`],
  }));
  return {
    id: `collection-${slug}`,
    name,
    description,
    theme: theme.title,
    itemIds: items.map(item => item.id),
    createdAt: new Date().toISOString(),
    items,
  };
}

function itemCollections(items: GlowItem[], unlockedIds: string[]) {
  const map = new Map<string, { id: string; name: string; items: GlowItem[]; unlocked: number }>();
  for (const item of items) {
    if (!['bra', 'panty', 'swim', 'hosiery', 'accessory', 'outfit', 'pants'].includes(item.slot)) continue;
    const key = slugifyText(item.collection || 'Loose Items');
    const entry = map.get(key) || { id: key, name: item.collection || 'Loose Items', items: [], unlocked: 0 };
    entry.items.push(item);
    if (unlockedIds.includes(item.id)) entry.unlocked += 1;
    map.set(key, entry);
  }
  return Array.from(map.values())
    .filter(collection => collection.items.length >= 2)
    .sort((a, b) => b.unlocked / b.items.length - a.unlocked / a.items.length || a.name.localeCompare(b.name));
}

function firstNewCompletedCollection(items: GlowItem[], beforeIds: string[], afterIds: string[]): CustomCollection | null {
  const before = new Set(beforeIds);
  const after = new Set(afterIds);
  for (const collection of itemCollections(items, afterIds)) {
    if (collection.items.length < 2) continue;
    const wasComplete = collection.items.every(item => before.has(item.id));
    const isComplete = collection.items.every(item => after.has(item.id));
    if (!wasComplete && isComplete) {
      return {
        id: `completed-${collection.id}`,
        name: collection.name,
        description: `${collection.items.length} matching pieces are now in Lucy's closet.`,
        theme: 'Complete set bonus unlocked',
        itemIds: collection.items.map(item => item.id),
        createdAt: new Date().toISOString(),
      };
    }
  }
  return null;
}

function matchesTokens(item: GlowItem, tokens: string[]) {
  if (!tokens.length) return true;
  const haystack = filterHaystack(item);
  return tokens.some(token => haystack.includes(token));
}

function equippedIds(eq: Equipped): GeneratedPhoto['equippedIds'] {
  return Object.fromEntries(
    Object.entries(eq)
      .filter(([, item]) => item)
      .map(([slot, item]) => [slot, item!.id])
  ) as GeneratedPhoto['equippedIds'];
}

function equippedFromIds(ids: GeneratedPhoto['equippedIds']): Equipped {
  const eq: Equipped = {};
  for (const [slot, id] of Object.entries(ids) as [EquipSlot, string][]) {
    const item = GLOW_ITEMS.find(i => i.id === id);
    if (item) eq[slot] = item;
  }
  return eq;
}

function clampAdultAge(age: number) {
  return Math.min(65, Math.max(MIN_DOLL_AGE, Math.round(Number.isFinite(age) ? age : DEFAULT_DOLL.age)));
}

function dollPromptItem(doll: DollProfile): GlowItem {
  const safeAge = clampAdultAge(doll.age);
  const idSeed = [
    doll.id, doll.name, safeAge, doll.ethnicity, doll.skinTone, doll.hairStyle, doll.hairColor,
    doll.height, doll.weight, doll.bust, doll.hips, doll.location,
  ].join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 140);
  const ethnicityPrompt = ethnicityPromptFor(doll.ethnicity);
  return {
    id: `doll-profile-${idSeed}`,
    name: `${doll.name || 'Muse'} Profile`,
    slot: 'storyKey',
    rarity: 'starter',
    requiresLevel: 1,
    collection: 'Muse Studio',
    flavor: 'Saved model identity for Cotton Club photo shoots.',
    boostLabel: 'Muse identity locked',
    tags: ['doll-profile', 'adult', 'woman', doll.ethnicity, doll.skinTone, doll.hairStyle, doll.hairColor, doll.weight, doll.location].filter(Boolean) as string[],
    addPrompt: [
      `photo of ${doll.name || 'the muse'}, an adult woman age ${safeAge}`,
      ethnicityPrompt ? `ethnicity / heritage: ${ethnicityPrompt}` : 'ethnicity / heritage not specified',
      `${doll.skinTone} skin tone`,
      `${doll.hairStyle} hairstyle`,
      `${doll.hairColor} hair color`,
      `identity lock: ${doll.height} height, ${doll.weight} build, ${doll.bust}, ${doll.hips}`,
      `${doll.bust}, ${doll.hips}`,
      `photoshoot location: ${doll.location}`,
      'consistent saved muse identity, adult fashion model proportions',
    ],
    removePrompt: ['photo of Lucy, an adult woman age 24', 'long brown hair'],
    negativePrompt: ['underage', 'under 24 years old', 'teen', 'teen-looking', 'college freshman', 'child', 'minor'],
    poseHint: `${doll.location} fashion photoshoot, adult model, full body, head to toe`,
    poseWeight: 1,
    boosts: {},
    unlocksCards: [],
  };
}

// Picks the most "headline" equipped item and returns its hero shot.
// Priority is hierarchical: the boldest piece wins.
function closetImage(eq: Equipped | null | undefined, level: number, streak: number): ImageSourcePropType {
  if (!eq) return CLOSET_LOOKS.starter;
  if (eq.shoes?.id === 'red-bottom-heels') return CLOSET_LOOKS.heels;
  if (eq.bra?.id === 'pink-heart-bra' || eq.panty?.id === 'pink-heart-panty') return CLOSET_LOOKS.valentine;
  if (eq.panty?.id === 'leopard-thong') return CLOSET_LOOKS.leopard;
  if (eq.accessory?.id === 'gold-body-chain') return CLOSET_LOOKS.bodyChain;
  if (eq.bra?.id === 'basic-sports-bra' || eq.shoes?.id === 'white-starter-sneakers') return CLOSET_LOOKS.sports;
  if (eq.makeup?.id === 'light-pink-makeup' || eq.makeup?.id === 'light-red-lip' || eq.hair?.id === 'frizz-serum' || eq.hairColor) return CLOSET_LOOKS.makeup;
  if (level >= 4 || streak >= 7) return CLOSET_LOOKS.makeup;
  return CLOSET_LOOKS.starter;
}

const EQUIP_LAYOUT: { side: 'left' | 'right'; slot: EquipSlot; icon: string }[] = [
  { side: 'left', slot: 'hair', icon: '💇' },
  { side: 'left', slot: 'hairColor', icon: '🎨' },
  { side: 'left', slot: 'outfit', icon: '👚' },
  { side: 'left', slot: 'layer', icon: '🧥' },
  { side: 'left', slot: 'pants', icon: '👖' },
  { side: 'left', slot: 'bra', icon: '👙' },
  { side: 'left', slot: 'shoes', icon: '👟' },
  { side: 'right', slot: 'makeup', icon: '💄' },
  { side: 'right', slot: 'nails', icon: '💅' },
  { side: 'right', slot: 'hosiery', icon: '🧦' },
  { side: 'right', slot: 'panty', icon: '🩲' },
  { side: 'right', slot: 'accessory', icon: '✨' },
  { side: 'right', slot: 'swim', icon: '🌊' },
];

function OptionChips({ options, value, onChange, labelFor }: { options: string[]; value: string; onChange: (value: string) => void; labelFor?: (value: string) => string }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.dollChipRail}>
      {options.map(option => (
        <Pressable
          key={option}
          style={({ pressed }) => [s.dollChip, value === option && s.dollChipOn, pressed && s.pressed]}
          onPress={() => onChange(option)}>
          <Text style={[s.dollChipTxt, value === option && s.dollChipTxtOn]}>{labelFor ? labelFor(option) : option}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function ethnicityPromptFor(value?: string) {
  if (!value || value === 'not specified') return undefined;
  return `${value} heritage`;
}

function scenePrompt(draft: SceneDraft) {
  return [
    `custom premium photoshoot scene: ${draft.location}`,
    `props: ${draft.props}`,
    `lighting: ${draft.lighting}`,
    `mood: ${draft.mood}`,
    `camera: ${draft.camera}`,
    'make it beautiful, model-like, shareable, polished Cotton Club editorial, centered subject, clean background depth',
  ].join(', ');
}

const INSTAGRAM_FILTER_DIRECTIONS = [
  'warm golden-hour Instagram filter, honey highlights, creamy skin tones, soft contrast, premium fashion feed polish',
  'soft pink flash-filter look, glossy dressing-room highlights, clean whites, subtle grain, boutique mirror-post energy',
  'cool VSCO-style Instagram filter, airy shadows, muted pastel color grade, crisp editorial detail',
  'high-gloss influencer flash filter, sharp eyes, luminous skin, punchy contrast, modern fashion-reel still',
  'dreamy disposable-camera Instagram filter, gentle grain, pastel bloom, candid but polished model portfolio feel',
  'clean luxury hotel Instagram filter, warm neutral shadows, champagne highlights, elegant social-post finish',
  'night-out Instagram filter, dark velvet shadows, rose-gold highlights, tasteful flash-editorial mood',
];

const INSTAGRAM_MODEL_DIRECTIONS = [
  'pose like a confident Instagram model: full-body vertical portrait, chin and full face visible, one hand near hair, relaxed hip shift, outfit sold clearly',
  'pose like a fashion influencer mirror post: full head visible with clean headroom, eyes in the upper third, playful expression, item details easy to inspect',
  'pose like a polished outfit-of-the-day reel cover: vertical 3:4 crop, face centered, shoulders relaxed, one leg angled, garment silhouette readable',
  'pose like a boutique model on Instagram: tasteful inviting confidence, soft eye contact, full face and full outfit in frame, no chopped forehead or chin',
  'pose like a premium social campaign still: elegant posture, slight movement, clear face, full-body framing, clothing texture and fit readable',
  'pose like a lounge editorial post: reclined or seated on a chaise, sofa, or beach chair, S-curve line, face visible, outfit details readable',
  'pose like a sunlit catalog post: beach-chair diagonal, one arm resting back, legs angled together, natural eye contact, full body in frame',
];

const WORLD_ACTIVITY_DIRECTIONS = [
  'world moment: she is doing something believable in the scene, not just posing — walking with a coffee, browsing a clothing rack, leaning on a balcony, checking her phone, laughing mid-step, or adjusting a bag',
  'world moment: candid editorial lifestyle energy, she interacts with the location and props naturally while the outfit remains readable',
  'world moment: fashion-campaign slice of life, movement in hair and posture, a real place with depth, not a blank studio pose',
  'world moment: social-post storytelling, she is caught between actions like leaving a boutique, stepping into an elevator, turning on a sidewalk, or picking up flowers',
  'world moment: playful behind-the-scenes fashion diary, candid expression, hands doing something natural, environment feels alive',
  'world moment: she relaxes on a lounge chair, hotel daybed, yacht sunpad, or beach chair like an editorial campaign still, not a stiff try-on',
  'world moment: she sells the outfit while using the scene furniture naturally — leaning, reclining, sitting at an angle, or turning back toward camera',
];

const PRIVATE_TRYON_ACTIVITY_DIRECTIONS = [
  'private try-on moment: she is adjusting a strap, turning toward the mirror, checking fit, laughing at herself, or stepping out from behind a curtain, tasteful and non-explicit',
  'private try-on moment: behind-the-scenes fitting-room energy, natural movement, fabric and coverage easy to judge, full face visible',
  'private try-on moment: candid adult fashion fitting, she interacts with the mirror or garment rack, not a stiff product pose',
  'private try-on moment: playful but tasteful confidence, full-body framing, the exact base-layer fit and fabric remain easy to inspect',
  'private try-on moment: tasteful reclined chaise or seated lounge fit-check, playful eye contact, exact fabric/cut readable, no explicit pose',
  'private try-on moment: over-shoulder or three-quarter rear catalog fit-check for narrow-back bottoms, face visible, adult fashion tone',
];

function randomInstagramShootDirection(eq?: Equipped, isDressingRoom = false) {
  const pick = (items: string[]) => items[Math.floor(Math.random() * items.length)];
  const activity = isDressingRoom ? pick(PRIVATE_TRYON_ACTIVITY_DIRECTIONS) : pick(WORLD_ACTIVITY_DIRECTIONS);
  const thongCue = eq && hasEquippedThong(eq)
    ? 'thong visibility cue: whenever the no-outerwear/base-layer view is shown, use a tasteful adult three-quarter rear, over-the-shoulder, or mirror angle so the backside fit, waistband, and rear coverage are visible while the face stays visible'
    : null;
  return [
    'default social-shoot direction:',
    pick(INSTAGRAM_FILTER_DIRECTIONS),
    pick(INSTAGRAM_MODEL_DIRECTIONS),
    activity,
    thongCue,
    'strict crop rule: vertical portrait photo, never landscape, never headless, never cropped at the forehead, keep the entire face visible and centered',
  ].join(' ');
}

function hasEquippedThong(eq: Equipped) {
  const panty = eq.panty;
  return !!panty && /\b(thong|string|v-string|g-string|narrow back|narrow-back)\b/.test(filterHaystack(panty));
}

function withPosePrompt(prompt: string, pose: PosePreset, eq?: Equipped) {
  const locationText = prompt.toLowerCase();
  const isDressingRoom = /\b(dressing|fitting|closet|boutique mirror|mirror studio|vanity|intimate velvet|cotton club dressing)\b/.test(locationText);
  const mirrorRule = isDressingRoom
    ? 'mirror policy: use a dressing-room mirror only here; the muse faces the camera/front in the room while the mirror behind her clearly shows the back view and clothing coverage'
    : 'location policy: no mirror in outdoor, club, hotel, rooftop, office, arcade, barn, beach, street, or non-dressing-room scenes unless custom prompt explicitly asks for one';
  const thongDirection = eq && hasEquippedThong(eq)
    ? isDressingRoom
      ? 'thong-specific dressing-room rule: front-facing adult fashion moment with full face visible; use the mirror behind her to show the thong/narrow-back backside fit, waistband, and coverage, tasteful and non-explicit'
      : 'thong-specific location rule: for non-dressing-room scenes, use a tasteful adult three-quarter rear or over-the-shoulder lifestyle moment with her backside toward the camera enough to show the thong/narrow-back fit, waistband, and coverage while keeping her face visible and staying non-explicit'
    : null;
  return [prompt, randomInstagramShootDirection(eq, isDressingRoom), mirrorRule, thongDirection, pose.prompt].filter(Boolean).join(', ');
}

function companionShootPrompt(companion: DollProfile, eq: Equipped) {
  const visiblePieces = Object.values(eq)
    .filter((item): item is GlowItem => !!item && item.slot !== 'storyKey')
    .map(item => item.name)
    .slice(0, 10)
    .join(', ');
  return [
    `second muse selected: bring in ${companion.name}, an adult woman age ${clampAdultAge(companion.age)} with ${companion.skinTone} skin, ${companion.hairColor} ${companion.hairStyle}, ${companion.height}, ${companion.weight} build`,
    companion.face ? `second muse face anchor: ${companion.face}` : null,
    companion.vibe ? `second muse vibe: ${companion.vibe}` : null,
    `companion styling: generate clothing closely related to the primary outfit${visiblePieces ? ` (${visiblePieces})` : ''} but not the same; use complementary colors, shared material/mood, alternate silhouette, different cut, different pattern, no copied exact bra or panty set`,
    'companion appears only when explicitly selected; both panels show the primary muse and companion together, playful and joking around, adult, tasteful, fashion-editorial, and clearly different people',
  ].filter(Boolean).join(', ');
}

function randomScenePrompt() {
  const pick = (items: string[]) => items[Math.floor(Math.random() * items.length)];
  return scenePrompt({
    location: pick(SCENE_LOCATIONS),
    props: pick(SCENE_PROPS),
    lighting: pick(SCENE_LIGHTING),
    mood: pick(SCENE_MOODS),
    camera: pick(SCENE_CAMERAS),
  });
}

function underwearPairKey(item: GlowItem) {
  const setTag = item.tags.find(tag => tag.startsWith('set-'));
  if (setTag) return setTag;
  return `${item.collection}|${item.name}`
    .toLowerCase()
    .replace(/\b(bra|panty|panties|thong|string|brief|bikini|bralette|plunge|tanga|cheeky|boyshort|hipster|longline|item card)\b/g, '')
    .replace(/[^a-z0-9|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STYLE_MATCH_TOKENS = [
  'pink', 'white', 'black', 'blue', 'purple', 'red', 'green', 'gold', 'silver', 'cream', 'ivory', 'gray', 'grey', 'brown', 'tan',
  'charcoal', 'blush', 'coral', 'peach', 'yellow', 'mint', 'sage', 'navy', 'lavender', 'lilac',
  'denim', 'cotton', 'jersey', 'heather', 'ribbed', 'lace', 'silk', 'satin', 'leather', 'latex', 'velvet', 'plaid', 'stripe', 'pinstripe', 'floral', 'heart',
  'sport', 'sports', 'athletic', 'strapless', 'bandeau', 'seamless', 'smooth', 'wireless', 'racerback', 'push-up', 'pushup', 't-shirt', 'tshirt',
  'basic', 'everyday', 'logo', 'modal', 'nude', 'beige', 'taupe', 'champagne', 'no-show', 'gym', 'yoga', 'beach', 'club', 'office', 'school', 'sleep', 'pajama', 'vintage', 'luxury', 'casual',
];
const NEUTRAL_STYLE_TOKENS = ['white', 'black', 'cream', 'ivory', 'gray', 'grey', 'charcoal', 'denim', 'cotton', 'jersey', 'heather', 'tan'];
const SEMANTIC_MATCH_PREFIXES = ['set-', 'palette-', 'fabric-', 'vibe-', 'occasion-', 'cut-', 'coverage-', 'fit-', 'layer-'];
const NEUTRAL_PALETTE_TAGS = new Set([
  'palette-white',
  'palette-black',
  'palette-cream',
  'palette-ivory',
  'palette-gray',
  'palette-grey',
  'palette-charcoal',
  'palette-nude',
  'palette-beige',
  'palette-taupe',
  'palette-champagne',
  'palette-tan',
  'palette-brown',
  'palette-denim',
]);
const ATHLETIC_TAGS = ['vibe-athletic', 'occasion-gym', 'fabric-jersey', 'fabric-ribbed'];
const GLAM_TAGS = ['vibe-glam', 'vibe-romantic', 'fabric-satin', 'fabric-silk', 'fabric-lace'];

function itemStyleTokens(item: GlowItem | undefined) {
  if (!item) return [];
  const text = filterHaystack(item);
  const semanticTags = item.tags.filter(tag => SEMANTIC_MATCH_PREFIXES.some(prefix => tag.startsWith(prefix)));
  const semanticWords = semanticTags.flatMap(tag => tag.split('-').slice(1));
  return Array.from(new Set([
    ...STYLE_MATCH_TOKENS.filter(token => text.includes(token)),
    ...semanticTags,
    ...semanticWords,
  ]));
}

function itemTagsWithPrefix(item: GlowItem, prefix: string) {
  return item.tags.filter(tag => tag.startsWith(prefix));
}

function sharedTagCount(a: GlowItem, b: GlowItem, prefix: string) {
  const aTags = new Set(itemTagsWithPrefix(a, prefix));
  return itemTagsWithPrefix(b, prefix).filter(tag => aTags.has(tag)).length;
}

function hasAnyTag(item: GlowItem, tags: string[]) {
  return tags.some(tag => item.tags.includes(tag));
}

function paletteClashPenalty(item: GlowItem, anchor: GlowItem) {
  const palettes = itemTagsWithPrefix(item, 'palette-');
  const anchorPalettes = itemTagsWithPrefix(anchor, 'palette-');
  if (!palettes.length || !anchorPalettes.length) return 0;
  if (palettes.some(tag => anchorPalettes.includes(tag))) return 0;
  const itemNeutral = palettes.every(tag => NEUTRAL_PALETTE_TAGS.has(tag));
  const anchorNeutral = anchorPalettes.every(tag => NEUTRAL_PALETTE_TAGS.has(tag));
  return itemNeutral || anchorNeutral ? 0 : 9;
}

function vibeClashPenalty(item: GlowItem, anchor: GlowItem) {
  const itemAthletic = hasAnyTag(item, ATHLETIC_TAGS);
  const anchorAthletic = hasAnyTag(anchor, ATHLETIC_TAGS);
  const itemGlam = hasAnyTag(item, GLAM_TAGS);
  const anchorGlam = hasAnyTag(anchor, GLAM_TAGS);
  if ((itemAthletic && anchorGlam) || (anchorAthletic && itemGlam)) return 7;
  if (item.tags.includes('vibe-lounge') && anchor.tags.includes('vibe-club')) return 6;
  if (anchor.tags.includes('vibe-lounge') && item.tags.includes('vibe-club')) return 6;
  return 0;
}

function itemMatchScore(item: GlowItem, anchors: GlowItem[]) {
  const tokens = new Set(itemStyleTokens(item));
  if (!tokens.size || !anchors.length) return 0;
  let score = 0;
  for (const anchor of anchors) {
    const anchorTokens = itemStyleTokens(anchor);
    for (const token of anchorTokens) {
      if (tokens.has(token)) score += NEUTRAL_STYLE_TOKENS.includes(token) ? 2 : 4;
    }
    score += sharedTagCount(item, anchor, 'set-') * 14;
    score += sharedTagCount(item, anchor, 'palette-') * 8;
    score += sharedTagCount(item, anchor, 'fabric-') * 5;
    score += sharedTagCount(item, anchor, 'vibe-') * 5;
    score += sharedTagCount(item, anchor, 'occasion-') * 4;
    score += sharedTagCount(item, anchor, 'fit-') * 3;
    score -= paletteClashPenalty(item, anchor);
    score -= vibeClashPenalty(item, anchor);
    if (anchor.collection === item.collection) score += 5;
  }
  if ([...tokens].some(token => NEUTRAL_STYLE_TOKENS.includes(token))) score += 1;
  return score;
}

function pickMatching<T extends GlowItem>(items: T[], anchors: GlowItem[], random = Math.random) {
  if (!items.length) return undefined;
  const scored = items
    .map(item => ({ item, score: itemMatchScore(item, anchors) + random() }))
    .sort((a, b) => b.score - a.score);
  const top = scored.slice(0, Math.min(4, scored.length));
  return top[Math.floor(random() * top.length)]?.item ?? scored[0]?.item;
}

function itemLooksLike(item: GlowItem | undefined, pattern: RegExp) {
  return !!item && pattern.test(filterHaystack(item));
}

function randomMuseEquipped(items: GlowItem[], context: AppContext = 'cotton'): Equipped {
  const pick = <T,>(list: T[]): T | undefined => list[Math.floor(Math.random() * list.length)];
  // Random fit should feel like the whole closet is being styled, even when the UI
  // is currently in the public Cotton lane that normally hides intimate categories.
  const usable = items;
  const bySlot = (slot: GlowItem['slot'], predicate: (item: GlowItem) => boolean = () => true) =>
    usable.filter(item => item.slot === slot && predicate(item));
  const eq: Equipped = {};

  const fullAttire = pick(bySlot('outfit', item => item.tags.includes('full-attire')));
  if (fullAttire && Math.random() < 0.08) {
    eq.outfit = fullAttire;
    const makeup = pick(bySlot('makeup'));
    const nails = pick(bySlot('nails'));
    if (makeup) eq.makeup = makeup;
    if (nails) eq.nails = nails;
    return eq;
  }

  const bras = bySlot('bra');
  const panties = bySlot('panty');
  const pairGroups = new Map<string, { bras: GlowItem[]; panties: GlowItem[] }>();
  for (const item of [...bras, ...panties]) {
    const key = underwearPairKey(item) || item.collection.toLowerCase();
    const group = pairGroups.get(key) ?? { bras: [], panties: [] };
    if (item.slot === 'bra') group.bras.push(item);
    if (item.slot === 'panty') group.panties.push(item);
    pairGroups.set(key, group);
  }
  const completePairs = [...pairGroups.values()].filter(group => group.bras.length && group.panties.length);
  const pair = completePairs.length && Math.random() < 0.55 ? pick(completePairs) : null;
  const bra = pair ? pick(pair.bras) : pick(bras);
  const panty = pair ? pickMatching(pair.panties, bra ? [bra] : []) : pickMatching(panties, bra ? [bra] : []);
  if (bra) eq.bra = bra;
  if (panty) eq.panty = panty;

  const baseOutfits = bySlot('outfit', item => !item.tags.includes('full-attire'));
  const outerLayers = baseOutfits.filter(isOuterLayerItem);
  const baseTops = baseOutfits.filter(item => !isOuterLayerItem(item));
  const dressLike = baseTops.filter(item => itemLooksLike(item, /\b(dress|gown|romper|jumpsuit|catsuit|bodysuit|uniform|costume)\b/));
  const topLike = baseTops.filter(item => !dressLike.includes(item));
  const wantsDress = dressLike.length > 0 && Math.random() < 0.28;
  const outfit = wantsDress ? pickMatching(dressLike, [bra, panty].filter(Boolean) as GlowItem[]) : pickMatching(topLike, [bra, panty].filter(Boolean) as GlowItem[]);
  const needsPants = !outfit || !itemLooksLike(outfit, /\b(dress|gown|romper|jumpsuit|catsuit|bodysuit|swimsuit|one-piece|uniform|costume)\b/);
  const pants = needsPants ? pickMatching(bySlot('pants'), [outfit, bra, panty].filter(Boolean) as GlowItem[]) : undefined;
  const layer = !wantsDress && outfit && Math.random() < 0.42 ? pickMatching(outerLayers, [outfit, pants, bra, panty].filter(Boolean) as GlowItem[]) : undefined;
  const swim = !outfit && Math.random() < 0.08 ? pickMatching(bySlot('swim'), [bra, panty].filter(Boolean) as GlowItem[]) : undefined;
  const hosieryOk = !!pants && itemLooksLike(pants, /\b(skirt|short|dress|mini|tutu)\b/) || !!outfit && itemLooksLike(outfit, /\b(dress|gown|uniform|costume)\b/);
  const hosiery = hosieryOk && Math.random() < 0.34 ? pickMatching(bySlot('hosiery'), [outfit, pants, bra, panty].filter(Boolean) as GlowItem[]) : undefined;
  const shoes = pickMatching(bySlot('shoes'), [outfit, pants, hosiery].filter(Boolean) as GlowItem[]);
  const makeup = pick(bySlot('makeup'));
  const nails = pick(bySlot('nails'));
  const accessory = pickMatching(bySlot('accessory', item => !item.tags.includes('intimate')), [outfit, pants, bra, panty].filter(Boolean) as GlowItem[]);
  if (outfit) eq.outfit = outfit;
  if (layer) eq.layer = layer;
  if (pants) eq.pants = pants;
  if (swim) eq.swim = swim;
  if (hosiery) eq.hosiery = hosiery;
  if (shoes) eq.shoes = shoes;
  if (makeup) eq.makeup = makeup;
  if (nails) eq.nails = nails;
  if (accessory && Math.random() > 0.35) eq.accessory = accessory;
  return eq;
}

function SceneBuilderModal({
  visible,
  draft,
  onChange,
  onClose,
  onStart,
}: {
  visible: boolean;
  draft: SceneDraft;
  onChange: (draft: SceneDraft) => void;
  onClose: () => void;
  onStart: () => void;
}) {
  const set = <K extends keyof SceneDraft>(key: K, value: SceneDraft[K]) => onChange({ ...draft, [key]: value });
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.sceneOverlay}>
        <PolkaDots />
        <Pressable style={s.zoomModalBackdrop} onPress={onClose} />
        <View style={s.sceneCard}>
          <View style={s.photoRevealTop}>
            <View>
              <Text style={s.catalogEyebrow}>Scene Builder</Text>
              <Text style={s.photoRevealTitle}>Custom shoot</Text>
            </View>
            <Pressable style={s.photoRevealClose} onPress={onClose}>
              <Ionicons name="close" size={20} color="#8D3162" />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.sceneBody}>
            <Text style={s.sceneLabel}>Art Direction References</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.scenePresetRail}>
              {ART_DIRECTION_PRESETS.map(preset => (
                <Pressable
                  key={preset.id}
                  style={({ pressed }) => [s.scenePresetCard, draft.location === preset.draft.location && s.scenePresetCardOn, pressed && s.pressed]}
                  onPress={() => onChange(preset.draft)}>
                  <View style={s.scenePresetSwatch}>
                    <Text style={s.scenePresetIcon}>{preset.id === 'golden-editorial' ? '☀' : preset.id === 'catalog-clean' ? '□' : preset.id === 'neon-story' ? '✦' : '◇'}</Text>
                  </View>
                  <Text style={s.scenePresetTitle}>{preset.title}</Text>
                  <Text style={s.scenePresetLesson}>{preset.lesson}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text style={s.sceneLabel}>Location</Text>
            <OptionChips options={SCENE_LOCATIONS} value={draft.location} onChange={value => set('location', value)} />
            <Text style={s.sceneLabel}>Props</Text>
            <OptionChips options={SCENE_PROPS} value={draft.props} onChange={value => set('props', value)} />
            <Text style={s.sceneLabel}>Lighting</Text>
            <OptionChips options={SCENE_LIGHTING} value={draft.lighting} onChange={value => set('lighting', value)} />
            <Text style={s.sceneLabel}>Mood</Text>
            <OptionChips options={SCENE_MOODS} value={draft.mood} onChange={value => set('mood', value)} />
            <Text style={s.sceneLabel}>Camera</Text>
            <OptionChips options={SCENE_CAMERAS} value={draft.camera} onChange={value => set('camera', value)} />
            <TextInput
              style={s.sceneInput}
              value={draft.props}
              onChangeText={value => set('props', value)}
              placeholder="Add custom props or details..."
              placeholderTextColor="#B76B91"
            />
          </ScrollView>
          <View style={s.photoRevealActions}>
            <Pressable style={({ pressed }) => [s.photoRevealSecondary, pressed && s.pressed]} onPress={onClose}>
              <Text style={s.photoRevealSecondaryTxt}>Exit</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [s.photoRevealPrimary, pressed && s.pressed]} onPress={onStart}>
              <Text style={s.photoRevealPrimaryTxt}>Start Shoot</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const DOLL_EDITOR_GUIDES = [
  {
    id: 'face',
    title: 'Face reference',
    copy: 'Keep the same face notes tight: eye shape, brows, smile, and the tiny details that make the muse feel familiar.',
    imageUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'hair',
    title: 'Hair and color',
    copy: 'Choose style and color like a casting sheet so photo shoots do not drift between looks.',
    imageUrl: 'https://images.unsplash.com/photo-1500917293891-ef795e70e1f6?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'shape',
    title: 'Height and build',
    copy: 'Use simple body language, build, and proportion notes instead of noisy measurements.',
    imageUrl: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'location',
    title: 'Default world',
    copy: 'A home base, personality, and feed voice give the model a memory before the outfit starts changing.',
    imageUrl: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=600&q=80',
  },
];

function DollEditor({
  visible,
  doll,
  dolls,
  onSave,
  onSelect,
  onClose,
}: {
  visible: boolean;
  doll: DollProfile;
  dolls: DollProfile[];
  onSave: (doll: DollProfile) => void;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<DollProfile>(doll);

  useEffect(() => {
    if (visible) setDraft(doll);
  }, [visible, doll]);

  const set = <K extends keyof DollProfile>(key: K, value: DollProfile[K]) => {
    setDraft(prev => ({ ...prev, [key]: value }));
  };

  const save = () => {
    onSave({ ...draft, age: clampAdultAge(draft.age), name: draft.name.trim() || 'Doll' });
    onClose();
  };

  const createNew = () => {
    setDraft(randomDoll(dolls.length + 1));
  };

  // ── Inspiration flow ─────────────────────────────────────────────────
  // User picks a photo, we run xAI vision analysis on it, and the returned
  // attributes get poured into the draft. They can tweak and save normally.
  const [inspoLoading, setInspoLoading] = useState(false);
  const [inspoError, setInspoError] = useState<string | null>(null);
  const [inspoVibe, setInspoVibe] = useState<string | null>(null);
  const [inspoFace, setInspoFace] = useState<string | null>(null);

  const buildFromInspiration = async () => {
    setInspoError(null);
    setInspoVibe(null);
    setInspoFace(null);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setInspoError('Photo library permission was denied.');
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.45,
        base64: true,
      });
      if (picked.canceled || !picked.assets?.length) return;

      const asset = picked.assets[0];
      const b64 = asset.base64;
      if (!b64) {
        setInspoError('Could not read the photo data.');
        return;
      }
      const mime = asset.mimeType || 'image/jpeg';
      const dataUri = `data:${mime};base64,${b64}`;

      setInspoLoading(true);
      const result = await analyzeDollFromImage(dataUri);
      setInspoLoading(false);

      if (!result.ok) {
        setInspoError(result.reason);
        return;
      }
      const a = result.profile;
      const fresh: DollProfile = {
        ...DEFAULT_DOLL,
        id: `doll-${Date.now()}`,
        name: a.nameSuggestion?.trim() || `Muse ${dolls.length + 1}`,
        age: a.age && a.age >= MIN_DOLL_AGE ? clampAdultAge(a.age) : DEFAULT_DOLL.age,
        ethnicity: DEFAULT_DOLL.ethnicity,
        skinTone: a.skinTone || DEFAULT_DOLL.skinTone,
        hairStyle: a.hairStyle || DEFAULT_DOLL.hairStyle,
        hairColor: a.hairColor || DEFAULT_DOLL.hairColor,
        hairLength: a.hairLength,
        hairTexture: a.hairTexture,
        height: a.height || DEFAULT_DOLL.height,
        weight: a.weight || DEFAULT_DOLL.weight,
        bodyShape: DEFAULT_DOLL.bodyShape,
        bust: a.bust || DEFAULT_DOLL.bust,
        hips: a.hips || DEFAULT_DOLL.hips,
        location: DEFAULT_DOLL.location,
        face: a.face,
        vibe: a.vibe,
        features: a.features,
        inspirationUri: dataUri,
        voice: pickRandom(MUSE_VOICES),
        createdAt: new Date().toISOString(),
      };
      setDraft(fresh);
      setInspoVibe(a.vibe || null);
      setInspoFace(a.face || null);
    } catch (e: any) {
      setInspoLoading(false);
      setInspoError(e?.message || 'Could not analyze the inspiration photo.');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.filterModalOverlay}>
        <Pressable style={s.filterModalBackdrop} onPress={onClose} />
        <View style={s.dollEditorCard}>
          <View style={s.filterModalHeader}>
            <View>
              <Text style={s.catalogEyebrow}>Muse Studio</Text>
              <Text style={s.filterModalTitle}>Create / Edit Muse</Text>
            </View>
            <Pressable style={s.photoRevealClose} onPress={onClose}>
              <Ionicons name="close" size={20} color="#8D3162" />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.dollEditorBody}>
            <View>
              <Text style={s.filterGroupLabel}>Saved Muses</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.dollChipRail}>
                {dolls.map(saved => (
                  <Pressable
                    key={saved.id}
                    style={({ pressed }) => [s.dollChip, saved.id === doll.id && s.dollChipOn, pressed && s.pressed]}
                    onPress={() => {
                      onSelect(saved.id);
                      setDraft(saved);
                    }}>
                    <Text style={[s.dollChipTxt, saved.id === doll.id && s.dollChipTxtOn]}>{saved.name}</Text>
                  </Pressable>
                ))}
                <Pressable style={({ pressed }) => [s.dollChip, pressed && s.pressed]} onPress={createNew}>
                  <Text style={s.dollChipTxt}>+ New Muse</Text>
                </Pressable>
                <Pressable
                  disabled={inspoLoading}
                  style={({ pressed }) => [s.dollChip, s.dollChipInspo, inspoLoading && s.dollChipDisabled, pressed && s.pressed]}
                  onPress={buildFromInspiration}>
                  <Text style={[s.dollChipTxt, s.dollChipInspoTxt]}>
                    {inspoLoading ? '⏳ Analyzing…' : '✨ From Inspiration'}
                  </Text>
                </Pressable>
              </ScrollView>
            </View>

            {inspoError ? (
              <View style={s.inspoStatusErr}>
                <Text style={s.inspoStatusErrTxt} numberOfLines={3}>⚠️ {inspoError}</Text>
              </View>
            ) : null}
            {(inspoVibe || inspoFace) && !inspoLoading ? (
              <View style={s.inspoStatusOk}>
                <Text style={s.inspoStatusEyebrow}>Vision analysis</Text>
                {inspoFace ? <Text style={s.inspoStatusTxt}>Face: {inspoFace}</Text> : null}
                {inspoVibe ? <Text style={s.inspoStatusTxt}>Vibe: {inspoVibe}</Text> : null}
                <Text style={s.inspoStatusHint}>Tweak fields below, set a name, then Save.</Text>
              </View>
            ) : null}

            <View style={s.dollGuidePanel}>
              <Text style={s.filterGroupLabel}>Visual setup guide</Text>
              <Text style={s.dollGuideIntro}>Use these as quick examples for what each muse detail controls.</Text>
              <View style={s.dollGuideStack}>
                {DOLL_EDITOR_GUIDES.map(guide => (
                  <ImageBackground
                    key={guide.id}
                    source={{ uri: guide.imageUrl }}
                    style={s.dollGuideCard}
                    imageStyle={s.dollGuideImage}>
                    <LinearGradient colors={['rgba(43,18,33,0.04)', 'rgba(43,18,33,0.76)']} style={s.dollGuideShade}>
                      <Text style={s.dollGuideTitle}>{guide.title}</Text>
                      <Text style={s.dollGuideCopy}>{guide.copy}</Text>
                    </LinearGradient>
                  </ImageBackground>
                ))}
              </View>
            </View>

            <View style={s.dollFieldRow}>
              <View style={s.dollInputGroup}>
                <Text style={s.filterGroupLabel}>Name</Text>
                <TextInput
                  value={draft.name}
                  onChangeText={text => set('name', text)}
                  placeholder="Muse name"
                  placeholderTextColor={C.muted}
                  style={s.dollInput}
                />
              </View>
              <View style={s.dollAgeGroup}>
                <Text style={s.filterGroupLabel}>Age 24+</Text>
                <View style={s.dollAgeStepper}>
                  <Pressable style={s.dollStepBtn} onPress={() => set('age', clampAdultAge(draft.age - 1))}><Text style={s.dollStepTxt}>-</Text></Pressable>
                  <Text style={s.dollAgeTxt}>{clampAdultAge(draft.age)}</Text>
                  <Pressable style={s.dollStepBtn} onPress={() => set('age', clampAdultAge(draft.age + 1))}><Text style={s.dollStepTxt}>+</Text></Pressable>
                </View>
              </View>
            </View>

            <Text style={s.filterGroupLabel}>Skin Tone</Text>
            <OptionChips options={DOLL_SKIN_TONES} value={draft.skinTone} onChange={value => set('skinTone', value)} />
            <Text style={s.filterGroupLabel}>Ethnicity / Heritage</Text>
            <OptionChips options={DOLL_ETHNICITIES} value={draft.ethnicity ?? 'not specified'} onChange={value => set('ethnicity', value)} />
            <Text style={s.filterGroupLabel}>Hair</Text>
            <OptionChips options={DOLL_HAIR_STYLES} value={draft.hairStyle} onChange={value => set('hairStyle', value)} />
            <Text style={s.filterGroupLabel}>Hair Color</Text>
            <OptionChips options={DOLL_HAIR_COLORS} value={draft.hairColor} onChange={value => set('hairColor', value)} />
            <Text style={s.filterGroupLabel}>Height</Text>
            <OptionChips options={DOLL_HEIGHTS} value={draft.height} onChange={value => set('height', value)} />
            <Text style={s.filterGroupLabel}>Build</Text>
            <OptionChips options={DOLL_WEIGHTS} value={draft.weight} onChange={value => set('weight', value)} />
            <Text style={s.filterGroupLabel}>Bust</Text>
            <OptionChips options={DOLL_BUST} value={draft.bust} onChange={value => set('bust', value)} />
            <Text style={s.filterGroupLabel}>Hips / Butt</Text>
            <OptionChips options={DOLL_HIPS} value={draft.hips} onChange={value => set('hips', value)} />
            <Text style={s.filterGroupLabel}>Default Location</Text>
            <OptionChips options={DOLL_LOCATIONS} value={draft.location} onChange={value => set('location', value)} />
            <Text style={s.filterGroupLabel}>Feed Voice</Text>
            <OptionChips
              options={MUSE_VOICES}
              value={draft.voice ?? 'founder'}
              onChange={value => set('voice', value as MuseVoice)}
              labelFor={value => MUSE_VOICE_LABELS[value as MuseVoice] ?? value}
            />
          </ScrollView>

          <View style={s.filterModalFooter}>
            <Pressable style={({ pressed }) => [s.filterResetBtn, pressed && s.pressed]} onPress={onClose}>
              <Text style={s.filterResetTxt}>Cancel</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [s.filterApplyBtn, pressed && s.pressed]} onPress={save}>
              <Text style={s.filterApplyTxt}>Save Muse</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function ZoomViewer({
  visible,
  title,
  source,
  fallback,
  children,
  onClose,
}: {
  visible: boolean;
  title: string;
  source?: ImageSourcePropType | null;
  fallback?: ReactNode;
  children?: ReactNode;
  onClose: () => void;
}) {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (visible) setScale(1);
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.zoomModalOverlay}>
        <PolkaDots />
        <Pressable style={s.zoomModalBackdrop} onPress={onClose} />
        <View style={s.zoomModalCard}>
          <View style={s.zoomModalHeader}>
            <Text style={s.zoomModalTitle} numberOfLines={1}>{title}</Text>
            <Pressable style={s.photoRevealClose} onPress={onClose}>
              <Ionicons name="close" size={20} color="#8D3162" />
            </Pressable>
          </View>
          <ScrollView
            style={s.zoomModalViewport}
            contentContainerStyle={s.zoomModalContent}
            maximumZoomScale={3}
            minimumZoomScale={1}
            centerContent>
            {children ? (
              <View style={[s.zoomModalImage, { transform: [{ scale }] }]}>
                {children}
              </View>
            ) : source ? (
              <Image source={source} style={[s.zoomModalImage, { transform: [{ scale }] }]} />
            ) : (
              <View style={[s.zoomModalImage, { transform: [{ scale }] }]}>{fallback}</View>
            )}
          </ScrollView>
          <View style={s.zoomControls}>
            <Pressable style={s.zoomControlBtn} onPress={() => setScale(value => Math.max(1, Number((value - 0.25).toFixed(2))))}>
              <Text style={s.zoomControlTxt}>-</Text>
            </Pressable>
            <Text style={s.zoomLevelTxt}>{Math.round(scale * 100)}%</Text>
            <Pressable style={s.zoomControlBtn} onPress={() => setScale(value => Math.min(3, Number((value + 0.25).toFixed(2))))}>
              <Text style={s.zoomControlTxt}>+</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Doll Picker ──────────────────────────────────────────────────────────────
// Horizontal rail of saved dolls shown right above the active-doll display.
// Tapping any doll opens an action sheet: Keep (X), Edit, History (their
// shoots), New Doll. Thumbnails come from the doll's most recent saved gen,
// falling back to a generic placeholder when no gens exist yet.

type DollPickerAction = 'keep' | 'edit' | 'history' | 'new' | null;

function dollThumbnailUri(doll: DollProfile, gallery: GeneratedPhoto[]): string | null {
  if (doll.thumbnailUri && (doll.thumbnailUri.startsWith('data:image/') || /^https?:\/\//.test(doll.thumbnailUri))) {
    return doll.thumbnailUri;
  }
  // Fallback: most recent stable photo for this doll
  const mine = gallery.filter(p => p.dollId === doll.id && (p.uri.startsWith('data:image/') || /^https?:\/\//.test(p.uri)));
  if (mine.length) return mine[0].uri;
  return null;
}

// Crops a doll thumbnail to the face. Combo shots are crop sheets, so use the
// dressed cell for chooser/profile thumbnails.
function DollFaceThumb({ uri, comboLayout, size }: {
  uri: string;
  comboLayout: ComboLayout;
  size: number;
}) {
  if (comboLayout === 'grid4' || comboLayout === 'grid5') {
    const innerWidth = size * 2.75;
    const innerHeight = innerWidth * (4 / 3);
    return (
      <View style={{ width: size, height: size, overflow: 'hidden', borderRadius: 12 }}>
        <Image
          source={{ uri }}
          style={{ width: innerWidth, height: innerHeight, marginLeft: -size * 0.08, marginTop: -size * 0.08 }}
          resizeMode="cover"
        />
      </View>
    );
  }
  const isDiptych = comboLayout === 'diptych';
  // The diptych has two panels side-by-side, each panel ~3:4 portrait. The
  // face sits roughly in the top 35-45% of each panel. Crop to the right
  // panel's face area.
  const panelWidth = isDiptych ? size * 2 : size;
  const innerWidth = isDiptych ? panelWidth * 2 : panelWidth * 1.6;
  const innerHeight = innerWidth * (4 / 3); // ~3:4 source aspect
  // Shift left so the right panel is visible (for diptych)
  const marginLeft = isDiptych ? -panelWidth - panelWidth * 0.5 : -panelWidth * 0.3;
  // Shift up so the face area dominates
  const marginTop = -innerHeight * 0.08;
  return (
    <View style={{ width: size, height: size, overflow: 'hidden', borderRadius: 12 }}>
      <Image
        source={{ uri }}
        style={{ width: innerWidth, height: innerHeight, marginLeft, marginTop }}
        resizeMode="cover"
      />
    </View>
  );
}

// Heuristic: assume any photo whose dimensions/aspect would suggest a diptych
// (we can't know without measuring), so we mark it from metadata when generated.
// For now infer from `layer === 'combo'` on the source photo when available.
function comboLayoutForGallery(gallery: GeneratedPhoto[], uri: string): ComboLayout {
  const photo = gallery.find(p => p.uri === uri && p.layer === 'combo');
  if (!photo) return 'auto';
  return photo.comboLayout ?? 'diptych';
}

function DollPicker({
  dolls,
  activeDoll,
  gallery,
  onSelect,
  onEdit,
  onShowHistory,
  onCreateNew,
  onRemove,
  onFillPhotos,
  onRegeneratePhoto,
  fillPhotosLoading = false,
  generatingDollIds = [],
}: {
  dolls: DollProfile[];
  activeDoll: DollProfile;
  gallery: GeneratedPhoto[];
  onSelect: (id: string) => void;
  onEdit: (id: string) => void;
  onShowHistory: (id: string) => void;
  onCreateNew: () => void;
  onRemove: (id: string) => void;
  onFillPhotos?: () => void;
  onRegeneratePhoto?: (id: string) => void;
  fillPhotosLoading?: boolean;
  generatingDollIds?: string[];
}) {
  // Three-dot menu: which doll's overflow menu is open (or null).
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const menuDoll = dolls.find(d => d.id === menuFor) || null;
  const closeMenu = () => setMenuFor(null);

  return (
    <View style={s.dollPickerWrap}>
      <View style={s.dollPickerTop}>
        <Text style={s.dollPickerHeader}>Your Muses</Text>
        {onFillPhotos ? (
          <Pressable
            disabled={fillPhotosLoading}
            style={({ pressed }) => [s.dollPickerFillBtn, fillPhotosLoading && s.dollPickerFillBtnOff, pressed && s.pressed]}
            onPress={onFillPhotos}>
            <Ionicons name="sparkles" size={12} color="#3A1A2A" />
            <Text style={s.dollPickerFillTxt}>{fillPhotosLoading ? 'Filling' : 'Fill Photos'}</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.dollPickerRail}>
        {dolls.map(d => {
          const active = d.id === activeDoll.id;
          const thumb = dollThumbnailUri(d, gallery);
          const comboLayout = thumb ? comboLayoutForGallery(gallery, thumb) : 'auto';
          const isGenerating = generatingDollIds.includes(d.id);
          return (
            <View key={d.id} style={s.dollPickerCard}>
              <Pressable
                style={({ pressed }) => [
                  s.dollPickerThumbWrap,
                  active && s.dollPickerThumbWrapOn,
                  pressed && s.pressed,
                ]}
                onPress={() => onSelect(d.id)}>
                {thumb ? (
                  <DollFaceThumb uri={thumb} comboLayout={comboLayout} size={88} />
                ) : (
                  <View style={s.dollPickerThumbPlaceholder}>
                    <Text style={s.dollPickerInitial}>{(d.name || '?')[0]?.toUpperCase()}</Text>
                  </View>
                )}
                {isGenerating ? (
                  <View style={s.dollPickerGeneratingBadge}>
                    <Text style={s.dollPickerGeneratingTxt}>Gen</Text>
                  </View>
                ) : null}
                {active ? (
                  <View style={s.dollPickerActiveBadge}>
                    <Text style={s.dollPickerActiveBadgeTxt}>Active</Text>
                  </View>
                ) : null}
                {/* Three-dot overflow menu (vertical) — top right of thumbnail */}
                <Pressable
                  style={({ pressed }) => [s.dollPickerMenuBtn, pressed && s.pressed]}
                  hitSlop={6}
                  onPress={(e) => {
                    e.stopPropagation?.();
                    setMenuFor(d.id);
                  }}>
                  <Text style={s.dollPickerMenuBtnTxt}>⋮</Text>
                </Pressable>
              </Pressable>
              <Text style={s.dollPickerName} numberOfLines={1}>{d.name}</Text>
            </View>
          );
        })}
        <View style={[s.dollPickerCard, s.dollPickerCardNew]}>
          <Pressable
            style={({ pressed }) => [s.dollPickerThumbWrap, s.dollPickerThumbNew, pressed && s.pressed]}
            onPress={onCreateNew}>
            <Text style={s.dollPickerNewIcon}>+</Text>
          </Pressable>
          <Text style={s.dollPickerName}>New Muse</Text>
        </View>
      </ScrollView>

      <Modal visible={!!menuDoll} transparent animationType="fade" onRequestClose={closeMenu}>
        <Pressable style={s.dollMenuOverlay} onPress={closeMenu}>
          <Pressable style={s.dollMenuCard} onPress={(e) => e.stopPropagation?.()}>
            <Text style={s.dollMenuTitle}>{menuDoll?.name || ''}</Text>
            <Pressable
              style={({ pressed }) => [s.dollMenuItem, pressed && s.pressed]}
              onPress={() => {
                if (menuDoll) {
                  onSelect(menuDoll.id);
                  onEdit(menuDoll.id);
                }
                closeMenu();
              }}>
              <Ionicons name="create-outline" size={16} color="#3A1A2A" />
              <Text style={s.dollMenuItemTxt}>Edit model</Text>
            </Pressable>
            {onRegeneratePhoto ? (
              <Pressable
                style={({ pressed }) => [s.dollMenuItem, pressed && s.pressed]}
                onPress={() => {
                  if (menuDoll) onRegeneratePhoto(menuDoll.id);
                  closeMenu();
                }}>
                <Ionicons name="sparkles-outline" size={16} color="#3A1A2A" />
                <Text style={s.dollMenuItemTxt}>Regenerate chooser photo</Text>
              </Pressable>
            ) : null}
            <Pressable
              style={({ pressed }) => [s.dollMenuItem, pressed && s.pressed]}
              onPress={() => {
                if (menuDoll) {
                  onSelect(menuDoll.id);
                  onShowHistory(menuDoll.id);
                }
                closeMenu();
              }}>
              <Ionicons name="images-outline" size={16} color="#3A1A2A" />
              <Text style={s.dollMenuItemTxt}>View history</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [s.dollMenuItem, s.dollMenuItemDanger, pressed && s.pressed]}
              onPress={() => {
                if (menuDoll) onRemove(menuDoll.id);
                closeMenu();
              }}>
              <Ionicons name="trash-outline" size={16} color="#B51E56" />
              <Text style={[s.dollMenuItemTxt, s.dollMenuItemDangerTxt]}>Remove muse</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function RPGCloset({
  equipped,
  doll,
  dolls,
  contextMode = 'cotton',
  selectedSlot,
  onSelectSlot,
  onOpenDollEditor,
  onCycleLocation,
  imageSource,
  imageIsCombo,
  imageComboLayout = 'auto',
  activePhoto,
  onMakeProfilePhoto,
  gen,
  photoshootReady,
  onPhotoshoot,
  companionDollId,
  onSetCompanionDollId,
  onUsePastShoot,
  workbench,
  onPhotoScrollLockChange,
}: {
  equipped: Equipped;
  doll: DollProfile;
  dolls: DollProfile[];
  selectedSlot: EquipSlot;
  onSelectSlot: (slot: EquipSlot) => void;
  onOpenDollEditor: () => void;
  onCycleLocation: () => void;
  imageSource: ImageSourcePropType;
  imageIsCombo: boolean;
  imageComboLayout?: ComboLayout;
  activePhoto?: GeneratedPhoto | null;
  onMakeProfilePhoto?: (photo: GeneratedPhoto) => void;
  gen: GenController;
  photoshootReady: boolean;
  onPhotoshoot: (layer?: 'full' | 'underwear' | 'outerwear' | 'combo') => void;
  companionDollId?: string | null;
  onSetCompanionDollId?: (id: string | null) => void;
  onUsePastShoot?: (photo: GeneratedPhoto) => void;
  contextMode?: AppContext;
  workbench?: ReactNode;
  onPhotoScrollLockChange?: (locked: boolean) => void;
}) {
  const isVelvet = contextMode === 'velvet';
  const [previewSide, setPreviewSide] = useState<DiptychSide>('dressed');
  const [pastShootsOpen, setPastShootsOpen] = useState(false);
  const [companionPickerOpen, setCompanionPickerOpen] = useState(false);
  const [photoSourceAspect, setPhotoSourceAspect] = useState<number | null>(null);
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const imageUri = typeof imageSource === 'object' && imageSource && 'uri' in imageSource
    ? String((imageSource as { uri?: string }).uri || '')
    : '';
  const isDesktopWorkspace = viewportWidth >= 860;
  const isMobilePreview = viewportWidth < 480;
  const desktopPreviewHeight = Math.max(720, Math.round(viewportHeight * 0.92));
  const previewWidth = isDesktopWorkspace
    ? Math.min(500, Math.max(390, Math.round(desktopPreviewHeight * 0.63)))
    : Math.min(isMobilePreview ? 410 : 438, Math.max(310, viewportWidth - (isMobilePreview ? 20 : 118)));
  const displayedPhotoAspect = (() => {
    if (!imageUri) return 0.72;
    if (!photoSourceAspect) return imageIsCombo ? 0.62 : 0.72;
    if (!imageIsCombo) return clampValue(photoSourceAspect, 0.52, 1.25);
    if (imageComboLayout === 'grid5') return clampValue((photoSourceAspect * 2) / 3, 0.52, 1.15);
    if (imageComboLayout === 'grid4') return clampValue(photoSourceAspect, 0.52, 1.15);
    return clampValue(photoSourceAspect / 2, 0.52, 1.05);
  })();
  const naturalPhotoHeight = Math.round(previewWidth / displayedPhotoAspect);
  const maxPhotoHeight = isDesktopWorkspace
    ? desktopPreviewHeight
    : Math.round(viewportHeight * (isMobilePreview ? 0.7 : 0.64));
  const fallbackPhotoHeight = isMobilePreview
    ? Math.min(Math.round(previewWidth * 1.45), Math.round(viewportHeight * 0.55))
    : Math.min(Math.round(previewWidth * 1.35), Math.round(viewportHeight * 0.58));
  const previewHeight = imageUri
    ? Math.min(naturalPhotoHeight, maxPhotoHeight)
    : isDesktopWorkspace ? desktopPreviewHeight : fallbackPhotoHeight;
  const photoFrameWidth = imageUri
    ? Math.min(previewWidth, Math.round(previewHeight * displayedPhotoAspect))
    : previewWidth;
  // Height of the right-side model panel (scrolls its own content independently).
  // Desktop: match photo height so both panes are even.
  // Mobile: remaining viewport after the photo + approximate header/padding (64 tabs + 40 outer).
  const panelScrollHeight = isDesktopWorkspace
    ? desktopPreviewHeight
    : Math.max(280, viewportHeight - previewHeight - 92);
  const personality = doll.vibe
    || doll.face
    || `${doll.hairColor} ${doll.hairStyle}, ${doll.skinTone} skin, ${doll.height}, ${doll.weight} build.`;
  const companionOptions = dolls.filter(candidate => candidate.id !== doll.id);
  const companionDoll = companionOptions.find(candidate => candidate.id === companionDollId) ?? null;
  useEffect(() => {
    setPreviewSide('dressed');
  }, [imageUri, imageComboLayout]);
  useEffect(() => {
    let alive = true;
    setPhotoSourceAspect(null);
    if (!imageUri) return () => { alive = false; };
    Image.getSize(
      imageUri,
      (width, height) => {
        if (alive && width > 0 && height > 0) setPhotoSourceAspect(width / height);
      },
      () => {
        if (alive) setPhotoSourceAspect(null);
      },
    );
    return () => { alive = false; };
  }, [imageUri]);
  const lockPhotoScroll = () => onPhotoScrollLockChange?.(true);
  const unlockPhotoScroll = () => onPhotoScrollLockChange?.(false);

  return (
    <View style={[s.rpgPanel, isVelvet && s.rpgPanelVelvet]}>
      <View style={[s.rpgWorkspace, isDesktopWorkspace && s.rpgWorkspaceDesktop]}>
        <View style={s.rpgLeftPane}>
          <View style={[s.rpgPhotoTitleBar, isVelvet && s.rpgPhotoTitleBarVelvet, { width: previewWidth }]}>
            <View style={s.rpgPhotoTitleCopy}>
              <Text style={[s.rpgModelName, isVelvet && s.rpgModelNameVelvet]} numberOfLines={1}>{doll.name}</Text>
              <Pressable onPress={onCycleLocation}>
                <Text style={[s.rpgCompactMeta, isVelvet && s.rpgCompactMetaVelvet]} numberOfLines={1}>
                  {clampAdultAge(doll.age)} - {doll.location} · {personality}
                </Text>
              </Pressable>
            </View>
            <Pressable style={[s.rpgPhotoIconBtn, isVelvet && s.rpgPhotoIconBtnVelvet]} onPress={onOpenDollEditor}>
              <Ionicons name="information-circle-outline" size={19} color={isVelvet ? '#F6D7B0' : C.white} />
            </Pressable>
            <Pressable style={[s.rpgPhotoIconBtn, pastShootsOpen && s.rpgPhotoIconBtnOn, isVelvet && s.rpgPhotoIconBtnVelvet]} onPress={() => setPastShootsOpen(true)}>
              <Ionicons name="hourglass-outline" size={17} color={pastShootsOpen ? C.black : isVelvet ? '#F6D7B0' : C.white} />
            </Pressable>
          </View>
          <View
            style={[s.rpgStage, isDesktopWorkspace && s.rpgStageDesktop]}
            onTouchStart={lockPhotoScroll}
            onTouchEnd={unlockPhotoScroll}
            onTouchCancel={unlockPhotoScroll}>
            <View
              style={[s.rpgLucyWrap, isVelvet && s.rpgLucyWrapVelvet, { width: photoFrameWidth, height: previewHeight }]}
              onTouchStart={lockPhotoScroll}
              onTouchEnd={unlockPhotoScroll}
              onTouchCancel={unlockPhotoScroll}>
              <ScrollView
                style={s.rpgPinchViewport}
                contentContainerStyle={{ width: photoFrameWidth, height: previewHeight }}
                maximumZoomScale={2.8}
                minimumZoomScale={1}
                bounces={false}
                bouncesZoom={false}
                centerContent
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}>
                <Pressable
                  style={[s.rpgImageTapLayer, { width: photoFrameWidth, height: previewHeight }]}
                  onPressIn={() => {
                    if (imageIsCombo && imageUri) {
                      setPreviewSide('underwear');
                    }
                  }}
                  onPressOut={() => setPreviewSide('dressed')}>
                  <PolkaDots />
                  <View style={s.rpgHalo} />
                  {imageIsCombo && activePhoto?.underwearUri ? (
                    <Image source={{ uri: previewSide === 'underwear' ? activePhoto.underwearUri : imageUri! }} style={[s.rpgLucy, s.rpgLucyGeneratedStage]} />
                  ) : imageIsCombo && imageUri ? (
                    <DiptychImage
                      uri={imageUri}
                      side={previewSide}
                      comboLayout={imageComboLayout}
                      style={{ width: photoFrameWidth - 18, height: previewHeight - 18, borderRadius: 8 }}
                      resizeMode="cover"
                      imageStyle={GENERATED_PHOTO_COVER_TOP_STYLE}
                    />
                  ) : (
                    <Image source={imageSource} style={[s.rpgLucy, imageUri ? s.rpgLucyGeneratedStage : AVATAR_FACE_CROP_STYLE]} />
                  )}
                  {imageIsCombo ? (
                    <View style={[s.rpgHoldPill, isVelvet && s.rpgHoldPillVelvet]}>
                      <Text style={[s.rpgHoldPillTxt, isVelvet && s.rpgHoldPillTxtVelvet]}>Hold to reveal underwear · release to dress</Text>
                    </View>
                  ) : null}
                  {activePhoto && onMakeProfilePhoto ? (
                    <Pressable
                      style={({ pressed }) => [s.rpgSetProfileBtn, pressed && s.pressed]}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        onMakeProfilePhoto(activePhoto);
                      }}>
                      <Ionicons name="person-circle-outline" size={13} color="#3A1A2A" />
                      <Text style={s.rpgSetProfileTxt}>Set Profile</Text>
                    </Pressable>
                  ) : null}
                  {gen.loading ? (
                    <View style={s.rpgPhotoBadge}>
                      <Text style={s.rpgPhotoBadgeTxt}>Generating shoot...</Text>
                    </View>
                  ) : null}
                </Pressable>
              </ScrollView>
              {onSetCompanionDollId && companionOptions.length ? (
                <Pressable
                  accessibilityLabel={companionDoll ? `Edit friend shoot with ${companionDoll.name}` : 'Add friend shoot muse'}
                  style={({ pressed }) => [
                    s.rpgFriendBtn,
                    companionDoll && s.rpgFriendBtnOn,
                    isVelvet && s.rpgFriendBtnVelvet,
                    pressed && s.pressed,
                  ]}
                  onPress={() => setCompanionPickerOpen(true)}>
                  {companionDoll ? (() => {
                    const thumb = dollThumbnailUri(companionDoll, gen.gallery);
                    return thumb ? (
                      <DollFaceThumb uri={thumb} comboLayout={comboLayoutForGallery(gen.gallery, thumb)} size={30} />
                    ) : (
                      <Text style={s.rpgFriendInitial}>{companionDoll.name.slice(0, 1).toUpperCase()}</Text>
                    );
                  })() : (
                    <Ionicons name="people-outline" size={20} color={isVelvet ? '#F6D7B0' : C.white} />
                  )}
                  {companionDoll ? (
                    <View style={s.rpgFriendBadge}>
                      <Ionicons name="checkmark" size={11} color={C.black} />
                    </View>
                  ) : null}
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>

        <View style={[s.rpgModelPanel, isVelvet && s.rpgModelPanelVelvet, { height: panelScrollHeight, ...(isDesktopWorkspace && { flex: 1 }) }]}>
          <Text style={s.classicEyebrow}>MODEL SELECTED</Text>
          <Text style={s.classicTitle}>{doll.name}</Text>
          <Text style={s.classicSmall}>{clampAdultAge(doll.age)} · {doll.location}</Text>
          <Text style={s.classicSmall}>{personality}</Text>
          {/* Pinned header — always visible while catalog scrolls below */}
          <View style={s.rpgCompactHeader}>
            <View style={{ flex: 1 }}><Text style={s.classicEyebrow}>OUTFIT SELECTION</Text><Text style={s.classicSmall}>Choose an outfit, then take a photo. Grok generation uses your paid xAI credits.</Text></View>
            <Pressable
              disabled={!photoshootReady || gen.loading}
              style={({ pressed }) => [
                s.photoshootBtn,
                s.photoshootBtnWide,
                isVelvet && s.photoshootBtnVelvet,
                (!photoshootReady || gen.loading) && s.photoshootBtnOff,
                pressed && s.pressed,
              ]}
              onPress={() => onPhotoshoot(isVelvet ? 'full' : 'outerwear')}>
              <Ionicons name="camera" size={13} color={isVelvet ? '#241018' : C.black} />
              <Text style={[s.photoshootBtnTxt, isVelvet && s.photoshootBtnTxtVelvet]}>{gen.loading ? 'Shooting' : 'Photo Shoot'}</Text>
            </Pressable>
            <Pressable disabled={!photoshootReady || gen.loading} onPress={() => onPhotoshoot('combo')}>
              <Text style={s.classicSmall}>Hold photo to reveal underwear</Text>
            </Pressable>
          </View>

          {/* Scrollable catalog area — the photo stays visible above/beside while this scrolls */}
          <ScrollView style={{ flex: 1, minHeight: 0 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {workbench ? (
              <View style={s.rpgWorkbenchSlot}>
                {workbench}
              </View>
            ) : null}
          </ScrollView>
        </View>
      </View>

      {gen.error ? (
        <View style={[s.genBadge, s.genBadgeErr]}>
          <Text style={s.genBadgeTxt} numberOfLines={2}>⚠️ {gen.error}</Text>
        </View>
      ) : null}
      <PastShootsModal
        visible={pastShootsOpen}
        gen={gen}
        doll={doll}
        onUsePastShoot={onUsePastShoot}
        onClose={() => setPastShootsOpen(false)}
      />
      {onSetCompanionDollId ? (
        <CompanionPickerModal
          visible={companionPickerOpen}
          dolls={dolls}
          activeDoll={doll}
          selectedDoll={companionDoll}
          gallery={gen.gallery}
          onSelect={onSetCompanionDollId}
          onClose={() => setCompanionPickerOpen(false)}
        />
      ) : null}
    </View>
  );
}

function SlotWorkbenchButton({
  slot,
  icon,
  item,
  active,
  tileWidth,
  onPress,
  onLongPress,
  onPressOut,
  onHoverIn,
  onHoverOut,
}: {
  slot: EquipSlot;
  icon: string;
  item?: GlowItem;
  active: boolean;
  tileWidth?: number;
  onPress: () => void;
  onLongPress?: (event: GestureResponderEvent) => void;
  onPressOut?: () => void;
  onHoverIn?: () => void;
  onHoverOut?: () => void;
}) {
  const art = itemArt(item);
  const fixedTileStyle = tileWidth ? { width: tileWidth, minWidth: tileWidth, maxWidth: tileWidth } : null;
  const thumbSize = tileWidth ? Math.max(74, tileWidth - 14) : undefined;
  return (
    <Pressable
      delayLongPress={180}
      style={({ pressed }) => [s.workbenchSlotBtn, fixedTileStyle, active && s.workbenchSlotBtnOn, pressed && s.pressed]}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressOut={onPressOut}
      onHoverIn={onHoverIn}
      onHoverOut={onHoverOut}>
      <View style={[s.workbenchSlotThumb, thumbSize ? { width: thumbSize, height: thumbSize } : null]}>
        {art ? (
          <Image source={art} style={s.workbenchSlotImg} resizeMode="cover" />
        ) : item ? (
          <ThemedItemArt item={item} style={s.workbenchSlotImg} />
        ) : (
          <SlotCategoryArt slot={slot} active={active} />
        )}
        <View style={[s.workbenchSlotIconBubble, item && s.workbenchSlotIconBubbleFilled]}>
          <Ionicons name={slotIconName(slot)} size={14} color={active ? C.black : C.white} />
        </View>
      </View>
      <Text style={[s.workbenchSlotLabel, active && s.workbenchSlotLabelOn]} numberOfLines={1}>{slotLabel(slot)}</Text>
    </Pressable>
  );
}

function SceneMoodSelector({
  draft,
  onChange,
  shootMode,
  onShootModeChange,
  pose,
  onCyclePose,
  onSelectPose,
  onOpenBuilder,
  contextMode = 'cotton',
}: {
  draft: SceneDraft;
  onChange: (draft: SceneDraft) => void;
  shootMode: ShootMode;
  onShootModeChange: (mode: ShootMode) => void;
  pose: PosePreset;
  onCyclePose: () => void;
  onSelectPose: (index: number) => void;
  onOpenBuilder: () => void;
  contextMode?: AppContext;
}) {
  const [filter, setFilter] = useState('all');
  const isVelvet = contextMode === 'velvet';
  const cards = SCENE_MOOD_CARDS.filter(card => filter === 'all' || card.filter === filter);
  const groups = ([
    ['indoors', 'Indoor Sets', 'Rooms, stores, lounges, and cozy lifestyle scenes.'],
    ['outdoors', 'Outdoor Sets', 'Street, rooftop, yacht, garden, and golden-hour ideas.'],
    ['studio', 'Studio Sets', 'Clean catalog direction when the outfit detail matters most.'],
  ] as const)
    .map(([id, title, subtitle]) => ({
      id,
      title,
      subtitle,
      cards: cards.filter(card => card.group === id),
    }))
    .filter(group => group.cards.length);
  return (
    <View style={[s.sceneMoodPanel, isVelvet && s.sceneMoodPanelVelvet]}>
      <View style={s.sceneMoodHeader}>
        <View>
          <Text style={[s.catalogEyebrow, isVelvet && s.catalogEyebrowVelvet]}>Scene Mood</Text>
          <Text style={[s.sceneMoodTitle, isVelvet && s.sceneMoodTitleVelvet]}>Build the shoot</Text>
        </View>
        <Pressable style={({ pressed }) => [s.sceneBuilderMiniBtn, pressed && s.pressed]} onPress={onOpenBuilder}>
          <Ionicons name="options-outline" size={15} color={C.black} />
          <Text style={s.sceneBuilderMiniTxt}>Builder</Text>
        </Pressable>
      </View>
      <View style={s.shootModeRow}>
        {([
          ['dressing', 'Dressing'],
          ['random', 'Random'],
          ['custom', 'Custom'],
        ] as [ShootMode, string][]).map(([id, label]) => (
          <Pressable
            key={id}
            style={({ pressed }) => [s.shootModeBtn, shootMode === id && s.shootModeBtnOn, pressed && s.pressed]}
            onPress={() => onShootModeChange(id)}>
            <Ionicons name={shootMode === id ? 'checkbox' : 'square-outline'} size={15} color={shootMode === id ? C.black : C.white} />
            <Text style={[s.shootModeTxt, shootMode === id && s.shootModeTxtOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        style={({ pressed }) => [s.poseToggleBtn, pressed && s.pressed]}
        onPress={onCyclePose}>
        <View style={s.poseToggleIcon}>
          <Ionicons name="body-outline" size={16} color={C.black} />
        </View>
        <View style={s.poseToggleCopy}>
          <Text style={s.poseToggleKicker}>Change Pose</Text>
          <Text style={s.poseToggleTxt}>{pose.label}</Text>
        </View>
        <Ionicons name="shuffle" size={16} color={C.white} />
      </Pressable>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.catalogPillRail}>
        {SCENE_STYLE_FILTERS.map(option => (
          <Pressable
            key={option.id}
            style={({ pressed }) => [s.catalogPill, filter === option.id && s.catalogPillOn, pressed && s.pressed]}
            onPress={() => setFilter(option.id)}>
            <Text style={[s.catalogPillTxt, filter === option.id && s.catalogPillTxtOn]}>{option.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={s.sceneMoodSection}>
        <View style={s.sceneMoodSectionHeader}>
          <Text style={[s.sceneMoodSectionTitle, isVelvet && s.sceneMoodNameVelvet]}>Pose Examples</Text>
          <Text style={s.sceneMoodSectionSub}>Pick a vibe, not just a stance.</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.scenePoseRail}>
          {POSE_PRESETS.map((preset, index) => {
            const selected = preset.label === pose.label;
            return (
              <Pressable
                key={preset.label}
                style={({ pressed }) => [s.scenePoseCard, selected && s.scenePoseCardOn, pressed && s.pressed]}
                onPress={() => {
                  onSelectPose(index);
                  onShootModeChange('custom');
                }}>
                <View style={s.scenePoseIcon}>
                  <Ionicons name={index === 3 ? 'phone-portrait-outline' : index === 4 ? 'return-down-back-outline' : 'body-outline'} size={18} color={selected ? C.black : C.white} />
                </View>
                <Text style={[s.scenePoseName, selected && s.scenePoseNameOn]}>{preset.label}</Text>
                <Text style={s.scenePoseCue} numberOfLines={2}>{preset.prompt.replace(/^pose override:\s*/i, '')}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <View style={s.sceneMoodList}>
        {groups.map(group => (
          <View key={group.id} style={s.sceneMoodSection}>
            <View style={s.sceneMoodSectionHeader}>
              <Text style={[s.sceneMoodSectionTitle, isVelvet && s.sceneMoodNameVelvet]}>{group.title}</Text>
              <Text style={s.sceneMoodSectionSub}>{group.subtitle}</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sceneMoodRail}>
              {group.cards.map(card => {
                const selected = draft.location === card.draft.location && draft.mood === card.draft.mood;
                return (
                  <Pressable
                    key={card.id}
                    style={({ pressed }) => [s.sceneMoodCard, selected && s.sceneMoodCardOn, pressed && s.pressed]}
                    onPress={() => {
                      onChange(card.draft);
                      onShootModeChange('custom');
                    }}>
                    <View style={[s.sceneMoodThumb, { backgroundColor: card.palette[0] }]}>
                      <View style={[s.sceneMoodSun, { backgroundColor: card.palette[1] }]} />
                      <View style={[s.sceneMoodFrame, { borderColor: card.palette[2] }]} />
                      <View style={[s.sceneMoodGround, { backgroundColor: card.palette[2] }]} />
                    </View>
                    <View style={s.sceneMoodCopy}>
                      <Text style={[s.sceneMoodName, isVelvet && s.sceneMoodNameVelvet]}>{card.title}</Text>
                      <Text style={[s.sceneMoodCue, isVelvet && s.sceneMoodCueVelvet]} numberOfLines={2}>{card.cue}</Text>
                      <Text style={s.sceneMoodMeta} numberOfLines={1}>{card.draft.location} · {card.draft.lighting}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ))}
      </View>
    </View>
  );
}

function ClosetWorkbench({
  activeTab,
  onTabChange,
  selectedSlot,
  onSelectSlot,
  onHoverSlot,
  equipped,
  catalogItems,
  contextMode,
  favoriteIds,
  seenItemIds,
  onEquip,
  onClearSlot,
  onToggleFavorite,
  onMarkSeen,
  sceneDraft,
  onSceneChange,
  shootMode,
  onShootModeChange,
  pose,
  onCyclePose,
  onSelectPose,
  onOpenSceneBuilder,
  onRandomizeFit,
  onClearAll,
}: {
  activeTab: WorkbenchTab;
  onTabChange: (tab: WorkbenchTab) => void;
  selectedSlot: EquipSlot;
  onSelectSlot: (slot: EquipSlot) => void;
  onHoverSlot?: (slot: EquipSlot | null) => void;
  equipped: Equipped;
  catalogItems: GlowItem[];
  contextMode: AppContext;
  favoriteIds: string[];
  seenItemIds: string[];
  onEquip: (item: GlowItem) => void;
  onClearSlot: (slot: EquipSlot) => void;
  onToggleFavorite: (itemId: string) => void;
  onMarkSeen: (itemId: string) => void;
  sceneDraft: SceneDraft;
  onSceneChange: (draft: SceneDraft) => void;
  shootMode: ShootMode;
  onShootModeChange: (mode: ShootMode) => void;
  pose: PosePreset;
  onCyclePose: () => void;
  onSelectPose: (index: number) => void;
  onOpenSceneBuilder: () => void;
  onRandomizeFit: () => void;
  onClearAll: () => void;
}) {
  const [expandedSlot, setExpandedSlot] = useState<EquipSlot | null>(selectedSlot);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [filterOpenSignal, setFilterOpenSignal] = useState(0);
  const { width, height } = useWindowDimensions();
  const slotLongPressRef = useRef(false);
  const [slotZoom, setSlotZoom] = useState<{ item: GlowItem; x: number; y: number } | null>(null);
  const isVelvet = contextMode === 'velvet';
  void activeTab;
  void onTabChange;
  void sceneDraft;
  void onSceneChange;
  void shootMode;
  void onShootModeChange;
  void pose;
  void onCyclePose;
  void onSelectPose;
  void onOpenSceneBuilder;
  useEffect(() => {
    setExpandedSlot(selectedSlot);
  }, [selectedSlot]);
  const drawerSlot = expandedSlot ?? selectedSlot;
  const selectedCatalogItems = catalogItems.filter(item => {
    const itemEquipSlot = equipSlotForItem(item);
    if (drawerSlot === 'outfit' && equipped.layer) return isUnderLayerTopItem(item);
    return itemEquipSlot === drawerSlot;
  });
  const selectedSlotDef = EQUIP_LAYOUT.find(entry => entry.slot === selectedSlot) ?? EQUIP_LAYOUT[0];
  const selectedSlotItem = equipped[selectedSlot];
  const chooseSlot = (slot: EquipSlot) => {
    onSelectSlot(slot);
    setExpandedSlot(slot);
  };
  const equipFromWorkbench = (item: GlowItem) => {
    const nextSlot = equipSlotForItem(item);
    onEquip(item);
    if (nextSlot === 'layer') {
      onSelectSlot('outfit');
      setExpandedSlot('outfit');
    }
  };
  const slotZoomWidth = Math.min(260, width - 24);
  const slotZoomHeight = Math.round(slotZoomWidth * 1.34);
  const slotZoomCardHeight = slotZoomHeight + 52;
  const slotZoomLeft = slotZoom ? Math.max(12, Math.min(width - slotZoomWidth - 12, slotZoom.x - slotZoomWidth / 2)) : 12;
  const slotZoomPreferredTop = slotZoom ? slotZoom.y - slotZoomCardHeight - 28 : 80;
  const slotZoomTop = slotZoom
    ? Math.max(20, Math.min(height - slotZoomCardHeight - 20, slotZoomPreferredTop < 20 ? slotZoom.y + 28 : slotZoomPreferredTop))
    : 80;
  const openSlotZoom = (item: GlowItem | undefined, event: GestureResponderEvent) => {
    if (!item) return;
    slotLongPressRef.current = true;
    const { pageX, pageY } = event.nativeEvent;
    setSlotZoom({ item, x: pageX || width / 2, y: pageY || height / 2 });
  };
  const closeSlotZoom = () => {
    setSlotZoom(null);
    setTimeout(() => {
      slotLongPressRef.current = false;
    }, 250);
  };
  return (
    <View style={[s.workbenchPanel, isVelvet && s.workbenchPanelVelvet]}>
      <View style={s.workbenchShell}>
        <View style={s.workbenchContent}>
          <View style={s.classicCategories}>
            {EQUIP_LAYOUT.map(({ slot, icon }) => (
              <SlotWorkbenchButton key={slot} slot={slot} icon={icon} item={equipped[slot]}
                active={slot === selectedSlot} tileWidth={82} onPress={() => chooseSlot(slot)} />
            ))}
          </View>
          <View style={s.workbenchActionRow}>
            <Pressable
              style={({ pressed }) => [s.workbenchRandomFitBtn, pressed && s.pressed]}
              onPress={onRandomizeFit}>
              <Ionicons name="shuffle" size={14} color={C.black} />
              <Text style={s.workbenchRandomTitle}>Random Fit</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [s.workbenchMiniActionBtn, pressed && s.pressed]}
              onPress={() => {
                setExpandedSlot(current => current ?? selectedSlot);
                setFilterOpenSignal(signal => signal + 1);
              }}>
              <Ionicons name="filter" size={13} color={C.white} />
              <Text style={s.workbenchMiniActionTxt}>Filters</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [s.workbenchMiniActionBtn, s.workbenchClearActionBtn, pressed && s.pressed]}
              onPress={onClearAll}>
              <Ionicons name="trash-outline" size={13} color="#FFF9FC" />
              <Text style={s.workbenchClearActionTxt}>Clear All</Text>
            </Pressable>
          </View>
          <View style={s.workbenchPickerRow}>
            <Pressable
              delayLongPress={180}
              style={({ pressed }) => [s.workbenchCategoryToggle, categoryMenuOpen && s.workbenchCategoryToggleOn, pressed && s.pressed]}
              onPress={() => setCategoryMenuOpen(true)}
              onLongPress={event => openSlotZoom(selectedSlotItem, event)}
              onPressOut={closeSlotZoom}>
              <View style={s.workbenchCategoryToggleArt}>
                {selectedSlotItem && itemArt(selectedSlotItem) ? (
                  <Image source={itemArt(selectedSlotItem)!} style={s.workbenchSlotImg} resizeMode="cover" />
                ) : selectedSlotItem ? (
                  <ThemedItemArt item={selectedSlotItem} style={s.workbenchSlotImg} />
                ) : (
                  <SlotCategoryArt slot={selectedSlotDef.slot} active />
                )}
                <View style={s.workbenchSlotIconBubble}>
                  <Ionicons name={slotIconName(selectedSlotDef.slot)} size={13} color={C.black} />
                </View>
              </View>
              <Text style={s.workbenchCategoryToggleTxt} numberOfLines={1}>{slotLabel(selectedSlotDef.slot)}</Text>
            </Pressable>
            <View style={s.workbenchSidePicker}>
              {selectedCatalogItems.length ? (
                <UnderwearCatalogSelector
                  slot={drawerSlot}
                  items={selectedCatalogItems}
                  equipped={equipped}
                  contextMode={contextMode}
                  layout="side"
                  favoriteIds={favoriteIds}
                  seenItemIds={seenItemIds}
                  onEquip={equipFromWorkbench}
                  onClearSlot={onClearSlot}
                  onToggleFavorite={onToggleFavorite}
                  onMarkSeen={onMarkSeen}
                  filterOpenSignal={filterOpenSignal}
                />
              ) : (
                <View style={s.workbenchSideEmpty}>
                  <Text style={s.galleryEmptyTitle}>Empty drawer.</Text>
                  <Text style={s.galleryEmptyTxt}>Try a different clothing type.</Text>
                </View>
              )}
            </View>
          </View>
          {equipped.layer && drawerSlot === 'outfit' ? (
            <View style={s.layerNudge}>
              <Ionicons name="layers-outline" size={14} color={C.black} />
              <Text style={s.layerNudgeTxt} numberOfLines={2}>
                {equipped.layer.name} is outerwear. Pick a shirt, tank, or cami underneath.
              </Text>
            </View>
          ) : null}
          {!expandedSlot ? (
            <View style={s.workbenchHintPanel}>
              <Text style={s.galleryEmptyTitle}>Pick a clothing type.</Text>
              <Text style={s.galleryEmptyTxt}>Selected buttons become fabric previews, so the outfit reads at a glance.</Text>
            </View>
          ) : null}
        </View>
      </View>
      <Modal visible={categoryMenuOpen} transparent animationType="fade" onRequestClose={() => setCategoryMenuOpen(false)}>
        <View style={s.workbenchMenuOverlay}>
          <Pressable style={s.workbenchMenuBackdrop} onPress={() => setCategoryMenuOpen(false)} />
          <View style={s.workbenchMenuCard}>
            <View style={s.switcherHeader}>
              <View>
                <Text style={s.catalogEyebrow}>Clothing Types</Text>
                <Text style={s.workbenchMenuTitle}>Choose a drawer</Text>
              </View>
              <Pressable style={s.photoRevealClose} onPress={() => setCategoryMenuOpen(false)}>
                <Ionicons name="close" size={20} color="#8D3162" />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.workbenchMenuList}>
              {EQUIP_LAYOUT.map(({ slot }) => {
                const item = equipped[slot];
                const active = slot === selectedSlot;
                const art = itemArt(item);
                return (
                  <Pressable
                    key={slot}
                    delayLongPress={180}
                    style={({ pressed }) => [s.workbenchMenuItem, active && s.workbenchMenuItemOn, pressed && s.pressed]}
                    onPress={() => {
                      chooseSlot(slot);
                      setCategoryMenuOpen(false);
                    }}
                    onLongPress={event => openSlotZoom(item, event)}
                    onPressOut={closeSlotZoom}>
                    <View style={s.workbenchMenuThumb}>
                      {art ? (
                        <Image source={art} style={s.workbenchSlotImg} resizeMode="cover" />
                      ) : item ? (
                        <ThemedItemArt item={item} style={s.workbenchSlotImg} />
                      ) : (
                        <SlotCategoryArt slot={slot} active={active} />
                      )}
                    </View>
                    <View style={s.workbenchMenuCopy}>
                      <Text style={[s.workbenchMenuName, active && s.workbenchMenuNameOn]}>{slotLabel(slot)}</Text>
                      <Text style={s.workbenchMenuMeta} numberOfLines={1}>{item ? item.name : 'Nothing selected'}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={active ? C.black : C.pale} />
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <Modal visible={!!slotZoom} transparent animationType="fade">
        <View style={s.catalogZoomOverlay} pointerEvents="none">
          {slotZoom ? (
            <View style={[s.catalogZoomCard, { left: slotZoomLeft, top: slotZoomTop, width: slotZoomWidth }]}>
              <View style={s.catalogZoomLabel}>
                <Text style={s.catalogZoomName} numberOfLines={1}>{slotZoom.item.name}</Text>
                <Text style={s.catalogZoomMeta}>Wearing · {slotLabel(equipSlotForItem(slotZoom.item))}</Text>
              </View>
              {itemArt(slotZoom.item) ? (
                <Image source={itemArt(slotZoom.item)!} style={[s.catalogZoomArt, { height: slotZoomHeight }]} />
              ) : (
                <ThemedItemArt item={slotZoom.item} style={[s.catalogTextArt, { height: slotZoomHeight }]} />
              )}
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

function UnderwearCatalogSelector({
  slot,
  items,
  equipped,
  contextMode = 'cotton',
  mixedSlots,
  layout = 'rail',
  onCollapse,
  favoriteIds,
  seenItemIds,
  onEquip,
  onClearSlot,
  onToggleFavorite,
  onMarkSeen,
  filterOpenSignal = 0,
}: {
  slot: EquipSlot;
  items: GlowItem[];
  equipped: Equipped;
  mixedSlots?: EquipSlot[];
  layout?: 'rail' | 'grid' | 'drawer' | 'side';
  onCollapse?: () => void;
  favoriteIds: string[];
  seenItemIds: string[];
  onEquip: (item: GlowItem) => void;
  onClearSlot: (slot: EquipSlot) => void;
  onToggleFavorite: (itemId: string) => void;
  onMarkSeen: (itemId: string) => void;
  filterOpenSignal?: number;
  contextMode?: AppContext;
}) {
  const isVelvet = contextMode === 'velvet';
  const isGrid = layout === 'grid';
  const isDrawer = layout === 'drawer';
  const isSide = layout === 'side';
  const isMixedUnderwear = !!mixedSlots?.includes('bra') && !!mixedSlots?.includes('panty');
  const selectedId = equipped[slot]?.id;
  const canClear = isClearableSlot(slot);
  const catalogLabel =
    isMixedUnderwear ? 'Bra + Panty Catalog'
    : slot === 'bra' ? 'Bra Catalog'
      : slot === 'panty' ? 'Panty Catalog'
        : slot === 'hosiery' ? 'Hosiery Catalog'
          : slot === 'pants' ? 'Pants Catalog'
            : slot === 'layer' ? 'Jacket Catalog'
            : slot === 'hair' ? 'Hair Catalog'
              : slot === 'hairColor' ? 'Hair Color Catalog'
                : slot === 'makeup' ? 'Makeup Catalog'
                  : slot === 'nails' ? 'Nail Catalog'
                    : slot === 'shoes' ? 'Shoe Catalog'
                      : slot === 'swim' ? 'Beach Catalog'
                : slot === 'outfit' ? 'Clothes Catalog'
                  : 'Accessory Catalog';
  const catalogNoun =
    isMixedUnderwear ? 'pieces'
    : slot === 'bra' ? 'bras'
      : slot === 'panty' ? 'panties'
        : slot === 'hosiery' ? 'hosiery'
            : slot === 'pants' ? 'pants'
              : slot === 'layer' ? 'layers'
            : slot === 'hair' ? 'styles'
              : slot === 'hairColor' ? 'colors'
                : slot === 'makeup' ? 'looks'
                  : slot === 'nails' ? 'nail sets'
                    : slot === 'shoes' ? 'shoes'
                      : slot === 'swim' ? 'beach pieces'
                : slot === 'outfit' ? 'clothes'
                  : 'accessories';
  const { width, height } = useWindowDimensions();
  const longPressRef = useRef(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [colorFilter, setColorFilter] = useState('all');
  const [zoom, setZoom] = useState<{ item: GlowItem; x: number; y: number } | null>(null);
  const [zoomViewer, setZoomViewer] = useState<GlowItem | null>(null);
  const availableTypeFilters = isMixedUnderwear
    ? ['all', 'favorites', 'bra', 'bralette', 'plunge', 'longline', 'sport', 'thong', 'string', 'bikini', 'cheeky', 'tanga', 'brief', 'high', 'hipster', 'boyshort', 'brazilian', 'ruffle', 'leather']
        .map(id => CATALOG_TYPE_FILTERS.find(filter => filter.id === id))
        .filter(Boolean) as typeof CATALOG_TYPE_FILTERS
    : typeFiltersForSlot(slot);
  useEffect(() => {
    if (!availableTypeFilters.some(filter => filter.id === typeFilter)) setTypeFilter('all');
  }, [slot, typeFilter, availableTypeFilters]);
  useEffect(() => {
    if (filterOpenSignal > 0) setFilterOpen(true);
  }, [filterOpenSignal]);
  const filterScope: CatalogFilterScope = isMixedUnderwear ? 'underwear' : slot;
  const filteredItems = items.filter(item => matchesCatalogFilter(item, typeFilter, colorFilter, favoriteIds, filterScope));
  const visibleCards = [
    ...(!isMixedUnderwear && canClear ? [null] : []),
    ...filteredItems,
  ];
  const drawerColumns = visibleCards.map(entry => [entry]);
  const typeLabel = CATALOG_TYPE_FILTERS.find(filter => filter.id === typeFilter)?.label ?? 'All Types';
  const colorLabel = CATALOG_COLOR_FILTERS.find(filter => filter.id === colorFilter)?.label ?? 'All Colors';
  const filtersActive = typeFilter !== 'all' || colorFilter !== 'all';
  const zoomWidth = Math.min(260, width - 24);
  const zoomHeight = Math.round(zoomWidth * 1.34);
  const zoomCardHeight = zoomHeight + 52;
  const zoomLeft = zoom ? Math.max(12, Math.min(width - zoomWidth - 12, zoom.x - zoomWidth / 2)) : 12;
  const preferredTop = zoom ? zoom.y - zoomCardHeight - 28 : 80;
  const zoomTop = zoom
    ? Math.max(20, Math.min(height - zoomCardHeight - 20, preferredTop < 20 ? zoom.y + 28 : preferredTop))
    : 80;
  const openZoom = (item: GlowItem, event: GestureResponderEvent) => {
    longPressRef.current = true;
    const { pageX, pageY } = event.nativeEvent;
    setZoom({ item, x: pageX || width / 2, y: pageY || height / 2 });
  };
  const closeZoom = () => {
    setZoom(null);
    setTimeout(() => {
      longPressRef.current = false;
    }, 250);
  };

  if (isSide) {
    return (
      <View style={[s.catalogSidePanel, isVelvet && s.catalogSidePanelVelvet]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.catalogSideGrid}>
          {visibleCards.map((entry, index) => {
            if (!entry) {
              return (
                <Pressable
                  key="side-clear"
                  onPress={() => onClearSlot(slot)}
                  style={({ pressed }) => [s.catalogSideCard, !selectedId && s.catalogCardOn, pressed && s.pressed]}>
                  <View style={[s.catalogSideArt, s.noneArtWrap]}>
                    <Text style={s.noneArtMark}>None</Text>
                    {!selectedId ? (
                      <View style={s.catalogOnBadge}>
                        <Text style={s.catalogOnBadgeTxt}>Clear</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={s.catalogSideName} numberOfLines={2}>No {slotLabel(slot)}</Text>
                </Pressable>
              );
            }
            const item = entry;
            const itemEquipSlot = equipSlotForItem(item);
            const on = equipped[itemEquipSlot]?.id === item.id || selectedId === item.id;
            const art = itemArt(item);
            const favorite = favoriteIds.includes(item.id);
            const isNew = !seenItemIds.includes(item.id);
            return (
              <Pressable
                key={item.id}
                onPressIn={() => { longPressRef.current = false; }}
                onPressOut={() => {
                  onMarkSeen(item.id);
                  closeZoom();
                }}
                onPress={() => {
                  onMarkSeen(item.id);
                  if (!longPressRef.current) onEquip(item);
                }}
                style={({ pressed }) => [s.catalogSideCard, on && s.catalogCardOn, pressed && s.pressed]}>
                <View style={s.catalogSideArt}>
                  {art ? (
                    <Image source={art} style={s.catalogArt} />
                  ) : (
                    <ThemedItemArt item={item} style={s.catalogTextArt} />
                  )}
                  <View style={s.catalogNumber}>
                    <Text style={s.catalogNumberTxt}>{index + 1}</Text>
                  </View>
                  {isNew ? (
                    <View style={s.catalogNewBadge}>
                      <Text style={s.catalogNewBadgeTxt}>New</Text>
                    </View>
                  ) : null}
                  <Pressable
                    style={({ pressed }) => [s.catalogZoomBtn, s.catalogZoomBtnSide, pressed && s.pressed]}
                    onPress={event => {
                      event.stopPropagation();
                      onMarkSeen(item.id);
                      setZoomViewer(item);
                    }}>
                    <Ionicons name="search" size={12} color="#FFF9FC" />
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [s.catalogFavBtn, s.catalogFavBtnSide, favorite && s.catalogFavBtnOn, pressed && s.pressed]}
                    onPress={event => {
                      event.stopPropagation();
                      onToggleFavorite(item.id);
                    }}>
                    <Ionicons name={favorite ? 'star' : 'star-outline'} size={12} color={favorite ? C.black : '#FFF9FC'} />
                  </Pressable>
                  {on ? (
                    <View style={s.catalogOnBadge}>
                      <Text style={s.catalogOnBadgeTxt}>Wearing</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={s.catalogSideName} numberOfLines={2}>{item.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {!filteredItems.length ? (
          <View style={s.catalogSideEmpty}>
            <Text style={s.galleryEmptyTitle}>No matches.</Text>
            <Text style={s.galleryEmptyTxt}>Use Filters to reset.</Text>
          </View>
        ) : null}
        <Modal visible={filterOpen} transparent animationType="fade" onRequestClose={() => setFilterOpen(false)}>
          <View style={s.filterModalOverlay}>
            <Pressable style={s.filterModalBackdrop} onPress={() => setFilterOpen(false)} />
            <View style={s.filterModalCard}>
              <View style={s.filterModalHeader}>
                <View>
                  <Text style={s.catalogEyebrow}>Catalog Filters</Text>
                  <Text style={s.filterModalTitle}>{slotLabel(slot)} drawer</Text>
                </View>
                <Pressable style={s.photoRevealClose} onPress={() => setFilterOpen(false)}>
                  <Ionicons name="close" size={20} color="#8D3162" />
                </Pressable>
              </View>

              <Text style={s.filterGroupLabel}>Type / Cut</Text>
              <View style={s.filterChipWrap}>
                {availableTypeFilters.map(filter => (
                  <Pressable
                    key={filter.id}
                    style={({ pressed }) => [s.filterChip, typeFilter === filter.id && s.filterChipOn, pressed && s.pressed]}
                    onPress={() => setTypeFilter(filter.id)}>
                    <Text style={[s.filterChipTxt, typeFilter === filter.id && s.filterChipTxtOn]}>{filter.label}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={s.filterGroupLabel}>Color / Vibe</Text>
              <View style={s.filterChipWrap}>
                {CATALOG_COLOR_FILTERS.map(filter => (
                  <Pressable
                    key={filter.id}
                    style={({ pressed }) => [s.filterChip, colorFilter === filter.id && s.filterChipOn, pressed && s.pressed]}
                    onPress={() => setColorFilter(filter.id)}>
                    <Text style={[s.filterChipTxt, colorFilter === filter.id && s.filterChipTxtOn]}>{filter.label}</Text>
                  </Pressable>
                ))}
              </View>

              <View style={s.filterModalFooter}>
                <Pressable style={({ pressed }) => [s.filterResetBtn, pressed && s.pressed]} onPress={() => { setTypeFilter('all'); setColorFilter('all'); }}>
                  <Text style={s.filterResetTxt}>Reset</Text>
                </Pressable>
                <Pressable style={({ pressed }) => [s.filterApplyBtn, pressed && s.pressed]} onPress={() => setFilterOpen(false)}>
                  <Text style={s.filterApplyTxt}>Show {filteredItems.length}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
        <Modal visible={!!zoom} transparent animationType="fade">
          <View style={s.catalogZoomOverlay} pointerEvents="none">
            {zoom ? (
              <View style={[s.catalogZoomCard, { left: zoomLeft, top: zoomTop, width: zoomWidth }]}>
                <View style={s.catalogZoomLabel}>
                  <Text style={s.catalogZoomName} numberOfLines={1}>{zoom.item.name}</Text>
                  <Text style={s.catalogZoomMeta}>{zoom.item.rarity} · {slotLabel(equipSlotForItem(zoom.item))}</Text>
                </View>
                {itemArt(zoom.item) ? (
                  <Image source={itemArt(zoom.item)!} style={[s.catalogZoomArt, { height: zoomHeight }]} />
                ) : (
                  <ThemedItemArt item={zoom.item} style={[s.catalogTextArt, { height: zoomHeight }]} />
                )}
              </View>
            ) : null}
          </View>
        </Modal>
        <ZoomViewer
          visible={!!zoomViewer}
          title={zoomViewer?.name ?? 'Catalog item'}
          source={zoomViewer ? itemArt(zoomViewer) : null}
          fallback={zoomViewer ? (
            <ThemedItemArt item={zoomViewer} style={s.catalogTextArt} />
          ) : null}
          onClose={() => setZoomViewer(null)}
        />
      </View>
    );
  }

  return (
    <View style={[s.catalogPanel, isDrawer && s.catalogPanelDrawer, isVelvet && s.catalogPanelVelvet]}>
      <View style={[s.catalogHeader, isGrid && s.catalogHeaderGrid]}>
        <View>
          <Text style={[s.catalogEyebrow, isVelvet && s.catalogEyebrowVelvet]}>{catalogLabel}</Text>
          <Text style={[s.catalogTitle, isDrawer && s.catalogTitleDrawer, isVelvet && s.catalogTitleVelvet]}>
            {isVelvet ? 'Choose a private boutique piece' : 'Tap a card to dress Lucy'}
          </Text>
        </View>
        <View style={s.catalogHeaderActions}>
          <Text style={[s.catalogCount, isVelvet && s.catalogCountVelvet]}>
            {filteredItems.length}/{items.length} {catalogNoun}
          </Text>
          <Pressable style={({ pressed }) => [s.catalogFilterBtn, filtersActive && s.catalogFilterBtnOn, pressed && s.pressed]} onPress={() => setFilterOpen(true)}>
            <Ionicons name="filter" size={13} color={filtersActive ? '#FFF9FC' : C.white} />
            <Text style={[s.catalogFilterBtnTxt, filtersActive && s.catalogFilterBtnTxtOn]}>Filter</Text>
          </Pressable>
        </View>
      </View>
      <View style={[s.catalogFilterSummary, isVelvet && s.catalogFilterSummaryVelvet]}>
        <Text style={[s.catalogFilterSummaryTxt, isVelvet && s.catalogFilterSummaryTxtVelvet]} numberOfLines={1}>{typeLabel} · {colorLabel}</Text>
        {filtersActive ? (
          <Pressable onPress={() => { setTypeFilter('all'); setColorFilter('all'); }}>
            <Text style={s.catalogFilterClearTxt}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
      {isDrawer ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.catalogDrawerRail}>
          {drawerColumns.map((column, columnIndex) => (
            <View key={`drawer-column-${columnIndex}`} style={s.catalogDrawerColumn}>
              {column.map((entry, entryIndex) => {
                if (!entry) {
                  return (
                    <Pressable
                      key={`clear-${entryIndex}`}
                      onPress={() => {
                        onClearSlot(slot);
                        onCollapse?.();
                      }}
                      style={({ pressed }) => [s.catalogCard, s.catalogCardDrawer, !selectedId && s.catalogCardOn, pressed && s.pressed]}>
                      <View style={[s.catalogArtWrap, s.catalogArtWrapDrawer, s.noneArtWrap]}>
                        <Text style={s.noneArtMark}>None</Text>
                        {!selectedId ? (
                          <View style={s.catalogOnBadge}>
                            <Text style={s.catalogOnBadgeTxt}>Clear</Text>
                          </View>
                        ) : null}
                      </View>
                      <View style={s.catalogBodyDrawer}>
                        <Text style={s.catalogName} numberOfLines={1}>No {slotLabel(slot)}</Text>
                      </View>
                    </Pressable>
                  );
                }
                const item = entry;
                const index = filteredItems.findIndex(candidate => candidate.id === item.id);
                const itemEquipSlot = equipSlotForItem(item);
                const on = equipped[itemEquipSlot]?.id === item.id || selectedId === item.id;
                const art = itemArt(item);
                const favorite = favoriteIds.includes(item.id);
                const isNew = !seenItemIds.includes(item.id);
                return (
                  <Pressable
                    key={item.id}
                    onPressIn={() => { longPressRef.current = false; }}
                    onPressOut={() => {
                      onMarkSeen(item.id);
                      closeZoom();
                    }}
                    onPress={() => {
                      onMarkSeen(item.id);
                      if (!longPressRef.current) {
                        onEquip(item);
                        onCollapse?.();
                      }
                    }}
                    style={({ pressed }) => [s.catalogCard, s.catalogCardDrawer, on && s.catalogCardOn, pressed && s.pressed]}>
                    <View style={[s.catalogArtWrap, s.catalogArtWrapDrawer]}>
                      {art ? (
                        <Image source={art} style={s.catalogArt} />
                      ) : (
                        <ThemedItemArt item={item} style={s.catalogTextArt} />
                      )}
                      <View style={s.catalogNumber}>
                        <Text style={s.catalogNumberTxt}>{index + 1}</Text>
                      </View>
                      {isNew ? (
                        <View style={s.catalogNewBadge}>
                          <Text style={s.catalogNewBadgeTxt}>New</Text>
                        </View>
                      ) : null}
                      <Pressable
                        style={({ pressed }) => [s.catalogZoomBtn, pressed && s.pressed]}
                        onPress={event => {
                          event.stopPropagation();
                          onMarkSeen(item.id);
                          setZoomViewer(item);
                        }}>
                        <Ionicons name="search" size={13} color="#FFF9FC" />
                      </Pressable>
                      <Pressable
                        style={({ pressed }) => [s.catalogFavBtn, favorite && s.catalogFavBtnOn, pressed && s.pressed]}
                        onPress={event => {
                          event.stopPropagation();
                          onToggleFavorite(item.id);
                        }}>
                        <Ionicons name={favorite ? 'star' : 'star-outline'} size={13} color={favorite ? C.black : '#FFF9FC'} />
                      </Pressable>
                      {on ? (
                        <View style={s.catalogOnBadge}>
                          <Text style={s.catalogOnBadgeTxt}>Wearing</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={s.catalogBodyDrawer}>
                      <Text style={s.catalogName} numberOfLines={1}>{item.name}</Text>
                      <Text style={s.catalogBoost} numberOfLines={1}>{item.boostLabel}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </ScrollView>
      ) : (
      <ScrollView
        horizontal={!isGrid}
        scrollEnabled={!isGrid}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={isGrid ? s.catalogGrid : s.catalogRail}>
        {!isMixedUnderwear && canClear ? (
          <Pressable
            onPress={() => onClearSlot(slot)}
            style={({ pressed }) => [s.catalogCard, isGrid && s.catalogCardGrid, !selectedId && s.catalogCardOn, pressed && s.pressed]}>
            <View style={[s.catalogArtWrap, s.noneArtWrap]}>
              <Text style={s.noneArtMark}>None</Text>
              {!selectedId ? (
                <View style={s.catalogOnBadge}>
                  <Text style={s.catalogOnBadgeTxt}>Clear</Text>
                </View>
              ) : null}
            </View>
            <View style={s.catalogBody}>
              <Text style={s.catalogName} numberOfLines={2}>No {slotLabel(slot)}</Text>
              <Text style={[s.catalogRarity, { color: C.muted }]}>empty</Text>
              <Text style={s.catalogBoost} numberOfLines={2}>Leave this slot bare.</Text>
            </View>
          </Pressable>
        ) : null}
        {filteredItems.map((item, index) => {
          const itemEquipSlot = equipSlotForItem(item);
          const on = equipped[itemEquipSlot]?.id === item.id || selectedId === item.id;
          const art = itemArt(item);
          const favorite = favoriteIds.includes(item.id);
          const isNew = !seenItemIds.includes(item.id);
          return (
            <Pressable
              key={item.id}
              onPressIn={() => { longPressRef.current = false; }}
              onPressOut={() => {
                onMarkSeen(item.id);
                closeZoom();
              }}
              onPress={() => {
                onMarkSeen(item.id);
                if (!longPressRef.current) {
                  onEquip(item);
                  onCollapse?.();
                }
              }}
              style={({ pressed }) => [s.catalogCard, isGrid && s.catalogCardGrid, on && s.catalogCardOn, pressed && s.pressed]}>
              <View style={s.catalogArtWrap}>
                {art ? (
                  <Image source={art} style={s.catalogArt} />
                ) : (
                  <ThemedItemArt item={item} style={s.catalogTextArt} />
                )}
                <View style={s.catalogNumber}>
                  <Text style={s.catalogNumberTxt}>{index + 1}</Text>
                </View>
                {isNew ? (
                  <View style={s.catalogNewBadge}>
                    <Text style={s.catalogNewBadgeTxt}>New</Text>
                  </View>
                ) : null}
                <Pressable
                  style={({ pressed }) => [s.catalogZoomBtn, pressed && s.pressed]}
                  onPress={event => {
                    event.stopPropagation();
                    onMarkSeen(item.id);
                    setZoomViewer(item);
                  }}>
                  <Ionicons name="search" size={13} color="#FFF9FC" />
                </Pressable>
                <Pressable
                  style={({ pressed }) => [s.catalogFavBtn, favorite && s.catalogFavBtnOn, pressed && s.pressed]}
                  onPress={event => {
                    event.stopPropagation();
                    onToggleFavorite(item.id);
                  }}>
                  <Ionicons name={favorite ? 'star' : 'star-outline'} size={13} color={favorite ? C.black : '#FFF9FC'} />
                </Pressable>
                {on ? (
                  <View style={s.catalogOnBadge}>
                    <Text style={s.catalogOnBadgeTxt}>Wearing</Text>
                  </View>
                ) : null}
              </View>
              <View style={s.catalogBody}>
                <Text style={s.catalogName} numberOfLines={2}>{item.name}</Text>
                <Text style={[s.catalogRarity, { color: rarityColor(item.rarity) }]}>{item.rarity}</Text>
                <Text style={s.catalogBoost} numberOfLines={2}>{item.boostLabel}</Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      )}
      {!filteredItems.length ? (
        <View style={s.catalogEmptyFilter}>
          <Text style={s.galleryEmptyTitle}>No matches in this drawer.</Text>
          <Text style={s.galleryEmptyTxt}>Try clearing one filter or switching the color group.</Text>
        </View>
      ) : null}
      <Text style={s.catalogHint}>
        Tap a card to wear it. Use the magnifier for a full zoom view.
      </Text>
      <Modal visible={filterOpen} transparent animationType="fade" onRequestClose={() => setFilterOpen(false)}>
        <View style={s.filterModalOverlay}>
          <Pressable style={s.filterModalBackdrop} onPress={() => setFilterOpen(false)} />
          <View style={s.filterModalCard}>
            <View style={s.filterModalHeader}>
              <View>
                <Text style={s.catalogEyebrow}>Catalog Filters</Text>
                <Text style={s.filterModalTitle}>{slotLabel(slot)} drawer</Text>
              </View>
              <Pressable style={s.photoRevealClose} onPress={() => setFilterOpen(false)}>
                <Ionicons name="close" size={20} color="#8D3162" />
              </Pressable>
            </View>

            <Text style={s.filterGroupLabel}>Type / Cut</Text>
            <View style={s.filterChipWrap}>
              {availableTypeFilters.map(filter => (
                <Pressable
                  key={filter.id}
                  style={({ pressed }) => [s.filterChip, typeFilter === filter.id && s.filterChipOn, pressed && s.pressed]}
                  onPress={() => setTypeFilter(filter.id)}>
                  <Text style={[s.filterChipTxt, typeFilter === filter.id && s.filterChipTxtOn]}>{filter.label}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={s.filterGroupLabel}>Color / Vibe</Text>
            <View style={s.filterChipWrap}>
              {CATALOG_COLOR_FILTERS.map(filter => (
                <Pressable
                  key={filter.id}
                  style={({ pressed }) => [s.filterChip, colorFilter === filter.id && s.filterChipOn, pressed && s.pressed]}
                  onPress={() => setColorFilter(filter.id)}>
                  <Text style={[s.filterChipTxt, colorFilter === filter.id && s.filterChipTxtOn]}>{filter.label}</Text>
                </Pressable>
              ))}
            </View>

            <View style={s.filterModalFooter}>
              <Pressable style={({ pressed }) => [s.filterResetBtn, pressed && s.pressed]} onPress={() => { setTypeFilter('all'); setColorFilter('all'); }}>
                <Text style={s.filterResetTxt}>Reset</Text>
              </Pressable>
              <Pressable style={({ pressed }) => [s.filterApplyBtn, pressed && s.pressed]} onPress={() => setFilterOpen(false)}>
                <Text style={s.filterApplyTxt}>Show {filteredItems.length}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <Modal visible={!!zoom} transparent animationType="fade">
        <View style={s.catalogZoomOverlay} pointerEvents="none">
          {zoom ? (
            <View style={[s.catalogZoomCard, { left: zoomLeft, top: zoomTop, width: zoomWidth }]}>
              <View style={s.catalogZoomLabel}>
                <Text style={s.catalogZoomName} numberOfLines={1}>{zoom.item.name}</Text>
                <Text style={s.catalogZoomMeta}>{zoom.item.rarity} · {slotLabel(equipSlotForItem(zoom.item))}</Text>
              </View>
              {itemArt(zoom.item) ? (
                <Image source={itemArt(zoom.item)!} style={[s.catalogZoomArt, { height: zoomHeight }]} />
              ) : (
                <ThemedItemArt item={zoom.item} style={[s.catalogTextArt, { height: zoomHeight }]} />
              )}
            </View>
          ) : null}
        </View>
      </Modal>
      <ZoomViewer
        visible={!!zoomViewer}
        title={zoomViewer?.name ?? 'Catalog item'}
        source={zoomViewer ? itemArt(zoomViewer) : null}
        fallback={zoomViewer ? (
          <ThemedItemArt item={zoomViewer} style={s.catalogTextArt} />
        ) : null}
        onClose={() => setZoomViewer(null)}
      />
    </View>
  );
}

function PhotoStudio({ gen, dollId, onReEquip, compact = false }: {
  gen: GenController;
  dollId?: string;
  onReEquip?: (photo: GeneratedPhoto) => void;
  compact?: boolean;
}) {
  const [photoSides, setPhotoSides] = useState<Record<string, DiptychSide>>({});
  // Each doll has its own shoot history. Filter strictly to photos tagged
  // with the active doll's id. Legacy photos (pre-dollId scoping) won't
  // appear here — they're not lost, just hidden until re-tagged.
  const stableGallery = gen.gallery.filter(photo =>
    isStablePhotoUri(photo.uri) && (!dollId || photo.dollId === dollId),
  );
  return (
    <View style={[s.galleryPanel, compact && s.galleryPanelCompact]}>
      <View style={s.galleryHeader}>
        <View>
          <Text style={s.catalogEyebrow}>Photo Studio</Text>
          <Text style={s.catalogTitle}>{compact ? 'Past shoots' : 'Saved shoots'}</Text>
        </View>
        <Text style={s.catalogCount}>{stableGallery.length} photos</Text>
      </View>

      {stableGallery.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.galleryRail}>
          {stableGallery.map(photo => {
            const isAvatar = gen.uri === photo.uri;
            const isCombo = photo.layer === 'combo';
            const photoSide = photoSides[photo.id] ?? 'dressed';
            const useShoot = () => {
              gen.usePhoto(photo);
              onReEquip?.(photo);
            };
            return (
              <View key={photo.id} style={[s.galleryCard, compact && s.galleryCardCompact, isAvatar && s.galleryCardOn]}>
                <Pressable
                  onPress={() => {
                    if (isCombo) {
                      setPhotoSides(prev => ({ ...prev, [photo.id]: nextComboSide(prev[photo.id] ?? 'dressed') }));
                    } else {
                      useShoot();
                    }
                  }}
                  style={s.galleryImageWrap}>
                  {isCombo ? (
                    <DiptychImage
                      uri={photo.uri}
                      side={photoSide}
                      comboLayout={photo.comboLayout ?? 'auto'}
                      style={{ width: compact ? 198 : 156, height: compact ? 264 : 208, borderRadius: 8 }}
                      resizeMode="contain"
                      imageStyle={GENERATED_PHOTO_STAGE_STYLE}
                    />
                  ) : (
                    <Image source={{ uri: photo.uri }} style={[s.galleryImage, GENERATED_PHOTO_STAGE_STYLE]} />
                  )}
                  {isCombo ? (
                    <View style={s.galleryHoldBadge}>
                      <Ionicons name={photoSide === 'underwear' || photoSide === 'left' || photoSide === 'kiss' ? 'heart' : 'shirt-outline'} size={10} color={C.black} />
                      <Text style={s.galleryHoldBadgeTxt}>{comboSideLabel(photoSide)} · tap</Text>
                    </View>
                  ) : null}
                </Pressable>
                {isAvatar ? <Text style={s.galleryAvatarBadge}>Avatar</Text> : null}
                <Text style={s.galleryDate}>
                  {new Date(photo.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </Text>
                <Text style={s.galleryPatch} numberOfLines={2}>
                  {photo.promptPatch || 'Original prompt'}
                </Text>
                <View style={s.galleryActions}>
                  <Pressable style={({ pressed }) => [s.galleryBtnPrimary, pressed && s.pressed]} onPress={useShoot}>
                    <Text style={s.galleryBtnPrimaryTxt}>Use</Text>
                  </Pressable>
                  <Pressable style={({ pressed }) => [s.galleryBtnGhost, pressed && s.pressed]} onPress={() => gen.deletePhoto(photo)}>
                    <Text style={s.galleryBtnGhostTxt}>Delete</Text>
                  </Pressable>
                </View>
                <View style={s.rerunStack}>
                  {GEN_RERUN_SUGGESTIONS.map(suggestion => (
                    <Pressable
                      key={suggestion}
                      disabled={gen.loading}
                      style={({ pressed }) => [s.rerunBtn, gen.loading && s.rerunBtnOff, pressed && s.pressed]}
                      onPress={() => gen.rerunPhoto(photo, suggestion)}>
                      <Text style={s.rerunBtnTxt} numberOfLines={1}>Rerun: {suggestion}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <View style={s.galleryEmpty}>
          <Text style={s.galleryEmptyTitle}>No shoots saved yet.</Text>
          <Text style={s.galleryEmptyTxt}>Hit Photo Shoot, review the framed result, then save the one that should become Lucy's RPG picture.</Text>
        </View>
      )}
    </View>
  );
}

function PastShootsModal({
  visible,
  gen,
  doll,
  onUsePastShoot,
  onClose,
}: {
  visible: boolean;
  gen: GenController;
  doll: DollProfile;
  onUsePastShoot?: (photo: GeneratedPhoto) => void;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const [photoSides, setPhotoSides] = useState<Record<string, DiptychSide>>({});
  const panelWidth = Math.min(430, Math.max(300, width - 28));
  const panelContentWidth = panelWidth - 24;
  const cardWidth = Math.floor((panelContentWidth - 28) / 2);
  const imageWidth = Math.max(134, cardWidth - 8);
  const imageHeight = Math.round(imageWidth * 4 / 3);
  const stableGallery = gen.gallery.filter(photo =>
    isStablePhotoUri(photo.uri) && (!doll.id || photo.dollId === doll.id),
  );
  const useShoot = (photo: GeneratedPhoto) => {
    gen.usePhoto(photo);
    onUsePastShoot?.(photo);
    onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.switcherOverlay}>
        <Pressable style={s.switcherBackdrop} onPress={onClose} />
        <View style={s.switcherPanel}>
          <View style={s.switcherHeader}>
            <View>
              <Text style={s.catalogEyebrow}>Past Shoots</Text>
              <Text style={s.switcherTitle}>{doll.name}'s posts</Text>
            </View>
            <Pressable style={s.photoRevealClose} onPress={onClose}>
              <Ionicons name="close" size={20} color="#8D3162" />
            </Pressable>
          </View>
          {stableGallery.length ? (
            <ScrollView contentContainerStyle={s.switcherGrid} showsVerticalScrollIndicator={false}>
              {stableGallery.map(photo => {
                const isAvatar = gen.uri === photo.uri;
                const isCombo = photo.layer === 'combo';
                const side = photoSides[photo.id] ?? 'dressed';
                return (
                  <View key={photo.id} style={[s.historyModalCard, { width: cardWidth }, isAvatar && s.galleryCardOn]}>
                    <View style={[s.historyModalImage, { width: imageWidth, height: imageHeight }]}>
                      <ScrollView
                        style={s.historyPinchViewport}
                        contentContainerStyle={{ width: imageWidth, height: imageHeight }}
                        maximumZoomScale={2.6}
                        minimumZoomScale={1}
                        bounces={false}
                        bouncesZoom={false}
                        centerContent
                        showsHorizontalScrollIndicator={false}
                        showsVerticalScrollIndicator={false}>
                        <Pressable
                          style={{ width: imageWidth, height: imageHeight }}
                          onPress={() => {
                            if (isCombo) {
                              setPhotoSides(prev => ({ ...prev, [photo.id]: nextComboSide(prev[photo.id] ?? 'dressed') }));
                            } else {
                              useShoot(photo);
                            }
                          }}>
                          {isCombo ? (
                            <DiptychImage
                              uri={photo.uri}
                              side={side}
                              comboLayout={photo.comboLayout ?? 'auto'}
                              style={{ width: imageWidth, height: imageHeight, borderRadius: 8 }}
                              resizeMode="cover"
                              imageStyle={GENERATED_PHOTO_COVER_TOP_STYLE}
                            />
                          ) : (
                            <Image source={{ uri: photo.uri }} style={[s.historyModalPhoto, GENERATED_PHOTO_COVER_TOP_STYLE]} />
                          )}
                          {isAvatar ? <Text style={s.galleryAvatarBadge}>Current</Text> : null}
                        </Pressable>
                      </ScrollView>
                    </View>
                    <Text style={s.galleryDate}>
                      {new Date(photo.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </Text>
                    <Text style={s.galleryPatch} numberOfLines={2}>{photo.promptPatch || 'Original prompt'}</Text>
                    <View style={s.galleryActions}>
                      <Pressable style={({ pressed }) => [s.galleryBtnPrimary, pressed && s.pressed]} onPress={() => useShoot(photo)}>
                        <Text style={s.galleryBtnPrimaryTxt}>Use</Text>
                      </Pressable>
                      <Pressable style={({ pressed }) => [s.galleryBtnGhost, pressed && s.pressed]} onPress={() => gen.deletePhoto(photo)}>
                        <Text style={s.galleryBtnGhostTxt}>Delete</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          ) : (
            <View style={s.galleryEmpty}>
              <Text style={s.galleryEmptyTitle}>No shoots yet.</Text>
              <Text style={s.galleryEmptyTxt}>Generate and save a shoot, then it will appear here in a tall 2-column history.</Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

type ClubFeedPost = {
  id: string;
  doll: DollProfile;
  headline: string;
  body: string;
  comment?: string;
  photo?: GeneratedPhoto;
  itemNames: string[];
  createdAt: string;
};

function museFeedLine(doll: DollProfile, kind: 'shoot' | 'roster' | 'fit', detail: string) {
  const voice = doll.voice ?? 'founder';
  const name = doll.name;
  if (kind === 'roster') {
    return ({
      founder: `${name} joined the roster and immediately asked where the mood board lives.`,
      romantic: `${name} joined Cotton Club and is already calling the dressing room dreamy.`,
      bold: `${name} walked in like the launch party started without her.`,
      polished: `${name} joined the roster with a calendar, a garment bag, and opinions.`,
      goofy: `${name} joined and promised to behave, which felt suspiciously specific.`,
      mysterious: `${name} joined quietly. Somehow everyone noticed.`,
    } as Record<MuseVoice, string>)[voice];
  }
  if (kind === 'fit') {
    return ({
      founder: `Current fit check: ${detail}. If this works, it is going in the store window.`,
      romantic: `Trying ${detail}. Soft, cute, maybe a little dangerous if the lighting behaves.`,
      bold: `${detail} is on. Someone tell the room to keep up.`,
      polished: `${detail} is styled. Clean lines first, drama second.`,
      goofy: `${detail} is on and nobody is allowed to ask how long it took.`,
      mysterious: `${detail}. No caption needed, which is the caption.`,
    } as Record<MuseVoice, string>)[voice];
  }
  return ({
    founder: `Posted a new shoot with ${detail}. Notes are open because the next version can be sharper.`,
    romantic: `New shoot is up. ${detail} looked sweeter on camera than expected.`,
    bold: `Posted the shoot. ${detail} did what it needed to do.`,
    polished: `Campaign test posted: ${detail}. Clean enough to archive, strong enough to revisit.`,
    goofy: `Shoot posted. ${detail} survived the chaos, unlike my patience.`,
    mysterious: `New frame saved. ${detail}. Let them guess the rest.`,
  } as Record<MuseVoice, string>)[voice];
}

function museCommentLine(doll: DollProfile, subject: DollProfile) {
  const voice = doll.voice ?? 'founder';
  return ({
    founder: `${subject.name}, save that. We can build a drop around it.`,
    romantic: `This is cute. Annoyingly cute, actually.`,
    bold: `Okay, but I would have pushed the pose harder.`,
    polished: `The styling reads expensive. Keep that direction.`,
    goofy: `Nobody touch anything. For once the chaos is working.`,
    mysterious: `Interesting. I would not explain it.`,
  } as Record<MuseVoice, string>)[voice];
}

function buildClubFeedPosts({
  dolls,
  activeDoll,
  gallery,
  allItems,
  equipped,
}: {
  dolls: DollProfile[];
  activeDoll: DollProfile;
  gallery: GeneratedPhoto[];
  allItems: GlowItem[];
  equipped: Equipped;
}): ClubFeedPost[] {
  const dollsById = new Map(dolls.map(doll => [doll.id, doll]));
  const itemById = new Map(allItems.map(item => [item.id, item]));
  const commenterFor = (doll: DollProfile) => dolls.find(other => other.id !== doll.id) ?? doll;
  const posts: ClubFeedPost[] = [];

  const currentItems = Object.values(equipped).filter(Boolean) as GlowItem[];
  if (currentItems.length) {
    const detail = currentItems.slice(0, 3).map(item => item.name).join(', ');
    const commenter = commenterFor(activeDoll);
    posts.push({
      id: `fit-${activeDoll.id}-${detail}`,
      doll: activeDoll,
      headline: 'Fit check',
      body: museFeedLine(activeDoll, 'fit', detail),
      comment: commenter.id !== activeDoll.id ? museCommentLine(commenter, activeDoll) : undefined,
      itemNames: currentItems.slice(0, 5).map(item => item.name),
      createdAt: new Date().toISOString(),
    });
  }

  for (const photo of gallery.filter(photo => isStablePhotoUri(photo.uri)).slice(0, 10)) {
    const doll = (photo.dollId && dollsById.get(photo.dollId)) || activeDoll;
    const itemNames = Object.values(photo.equippedIds)
      .map(id => id ? itemById.get(id)?.name : null)
      .filter(Boolean) as string[];
    const detail = itemNames.slice(0, 3).join(', ') || photo.promptPatch || 'a new styling test';
    const commenter = commenterFor(doll);
    posts.push({
      id: `shoot-${photo.id}`,
      doll,
      headline: 'New shoot saved',
      body: museFeedLine(doll, 'shoot', detail),
      comment: commenter.id !== doll.id ? museCommentLine(commenter, doll) : undefined,
      photo,
      itemNames,
      createdAt: photo.createdAt,
    });
  }

  for (const doll of dolls.slice(0, 6)) {
    posts.push({
      id: `roster-${doll.id}`,
      doll,
      headline: 'Muse joined',
      body: museFeedLine(doll, 'roster', ''),
      itemNames: [],
      createdAt: doll.createdAt || '2026-05-01T12:00:00.000Z',
    });
  }

  return posts
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 18);
}

function ClubFeed({
  dolls,
  activeDoll,
  gen,
  allItems,
  equipped,
}: {
  dolls: DollProfile[];
  activeDoll: DollProfile;
  gen: GenController;
  allItems: GlowItem[];
  equipped: Equipped;
}) {
  const posts = buildClubFeedPosts({ dolls, activeDoll, gallery: gen.gallery, allItems, equipped });
  return (
    <View style={s.feedPanel}>
      <View style={s.feedHero}>
        <View>
          <Text style={s.catalogEyebrow}>Club Feed</Text>
          <Text style={s.feedTitle}>Recent studio chatter</Text>
        </View>
        <Text style={s.feedMeta}>{posts.length} posts</Text>
      </View>
      <Text style={s.feedIntro}>
        Muses react to shoots, outfits, and roster changes using their saved voice. This is the local version of the AI response layer.
      </Text>
      {posts.map(post => (
        <View key={post.id} style={s.feedCard}>
          <View style={s.feedCardTop}>
            <View style={s.feedAvatar}>
              <Text style={s.feedAvatarTxt}>{post.doll.name.slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={s.feedHeadCopy}>
              <Text style={s.feedMuseName}>{post.doll.name}</Text>
              <Text style={s.feedHeadline}>{post.headline} - {MUSE_VOICE_LABELS[post.doll.voice ?? 'founder']}</Text>
            </View>
            <Text style={s.feedDate}>{new Date(post.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
          </View>
          <Text style={s.feedBody}>{post.body}</Text>
          {post.photo ? (
            <Pressable style={({ pressed }) => [s.feedPhotoRow, pressed && s.pressed]} onPress={() => gen.usePhoto(post.photo!)}>
              <Image source={{ uri: post.photo.uri }} style={s.feedPhoto} />
              <View style={s.feedPhotoCopy}>
                <Text style={s.feedPhotoTitle}>Open shoot</Text>
                <Text style={s.feedPhotoSub} numberOfLines={2}>{post.photo.promptPatch || 'Original prompt'}</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={C.rose} />
            </Pressable>
          ) : null}
          {post.itemNames.length ? (
            <View style={s.feedTagRow}>
              {post.itemNames.slice(0, 4).map(name => (
                <Text key={name} style={s.feedTag} numberOfLines={1}>{name}</Text>
              ))}
            </View>
          ) : null}
          {post.comment ? (
            <View style={s.feedComment}>
              <Text style={s.feedCommentTxt}>{post.comment}</Text>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function PolkaDots() {
  return (
    <View style={s.polkaLayer} pointerEvents="none">
      {POLKA_DOTS.map((dot, index) => (
        <View
          key={index}
          style={[
            s.polkaDot,
            { left: dot.left, top: dot.top, width: dot.size, height: dot.size, opacity: dot.opacity },
          ]}
        />
      ))}
    </View>
  );
}

type DiptychSide = 'full' | 'left' | 'right' | 'dressed' | 'undressing' | 'underwear' | 'playful' | 'kiss';
type ComboLayout = 'auto' | 'diptych' | 'grid4' | 'grid5';

const COMBO_VIEW_ORDER: DiptychSide[] = ['dressed', 'underwear'];
const GRID5_VIEW_ORDER: DiptychSide[] = ['dressed', 'undressing', 'underwear', 'playful', 'kiss'];
const GRID4_VIEW_ORDER: DiptychSide[] = ['dressed', 'undressing', 'underwear', 'playful'];
const COMBO_VIEW_LABELS: Record<DiptychSide, string> = {
  full: 'All',
  left: 'No Clothes',
  right: 'Clothes',
  dressed: 'Clothes',
  undressing: 'Stage 2',
  underwear: 'No Clothes',
  playful: 'Stage 4',
  kiss: 'Final',
};

function normalizeComboSide(side: DiptychSide): DiptychSide {
  if (side === 'left') return 'underwear';
  if (side === 'right' || side === 'full') return 'dressed';
  return side;
}

function nextComboSide(side: DiptychSide): DiptychSide {
  const normalized = normalizeComboSide(side);
  const index = COMBO_VIEW_ORDER.indexOf(normalized);
  return COMBO_VIEW_ORDER[(index + 1) % COMBO_VIEW_ORDER.length] ?? 'dressed';
}

function comboSideLabel(side: DiptychSide) {
  return COMBO_VIEW_LABELS[side] ?? 'View';
}

// Crops combo source images to one chosen view. New photos are side-by-side
// diptychs; older saves may be 2x2 or 3x2 grids.
function DiptychImage({ uri, side, style, resizeMode = 'cover', imageStyle, comboLayout = 'auto', onLoad, onError }: {
  uri: string;
  side: DiptychSide;
  style: { width: number; height: number; borderRadius?: number };
  resizeMode?: 'cover' | 'contain';
  imageStyle?: object;
  comboLayout?: ComboLayout;
  onLoad?: () => void;
  onError?: () => void;
}) {
  const [sourceAspect, setSourceAspect] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    setSourceAspect(null);
    Image.getSize(
      uri,
      (width, height) => {
        if (alive && width > 0 && height > 0) setSourceAspect(width / height);
      },
      () => {
        if (alive) setSourceAspect(null);
      },
    );
    return () => { alive = false; };
  }, [uri]);
  const w = style.width;
  const h = style.height;
  const isFull = side === 'full';
  if (!isFull && (comboLayout === 'grid4' || comboLayout === 'grid5')) {
    const normalized = comboLayout === 'grid4' && side === 'kiss' ? 'playful' : normalizeComboSide(side);
    const gridOrder = comboLayout === 'grid5' ? GRID5_VIEW_ORDER : GRID4_VIEW_ORDER;
    const index = Math.max(0, gridOrder.indexOf(normalized));
    const cols = comboLayout === 'grid5' ? 3 : 2;
    const rows = 2;
    const col = index % cols;
    const row = Math.floor(index / cols);
    const fallbackAspect = (cols * w) / (rows * h);
    const actualAspect = sourceAspect ?? fallbackAspect;
    const renderHeight = Math.max(rows * h, (cols * w) / actualAspect);
    const renderWidth = renderHeight * actualAspect;
    const cellWidth = renderWidth / cols;
    const cellHeight = renderHeight / rows;
    const marginLeft = -(cellWidth * col) - Math.max(0, (cellWidth - w) / 2);
    const marginTop = -(cellHeight * row) - Math.max(0, (cellHeight - h) / 2);
    return (
      <View style={{ width: w, height: h, overflow: 'hidden', borderRadius: style.borderRadius, backgroundColor: '#FFE3EF' }}>
        <Image
          source={{ uri }}
          style={[
            imageStyle,
            {
              width: renderWidth,
              height: renderHeight,
              marginLeft,
              marginTop,
              resizeMode: 'stretch',
              objectFit: 'fill',
            } as any,
          ]}
          resizeMode={'stretch' as any}
          onLoad={onLoad}
          onError={onError}
        />
      </View>
    );
  }
  // Some older saves were tagged as combo even though the provider returned
  // one portrait. Do not slice those; showing the full portrait keeps faces.
  const isSinglePortrait = sourceAspect !== null && sourceAspect < 1.16;
  if (isFull || isSinglePortrait) {
    return (
      <View style={{ width: w, height: h, overflow: 'hidden', borderRadius: style.borderRadius, backgroundColor: '#FFE3EF' }}>
        <Image
          source={{ uri }}
          style={[{ width: w, height: h }, imageStyle]}
          resizeMode={resizeMode}
          onLoad={onLoad}
          onError={onError}
        />
      </View>
    );
  }
  const innerWidth = isFull ? w : w * 2;
  const normalizedSide = normalizeComboSide(side);
  const offset = normalizedSide === 'underwear' ? -w : 0;
  return (
    <View style={{ width: w, height: h, overflow: 'hidden', borderRadius: style.borderRadius, backgroundColor: '#FFE3EF' }}>
      <Image
        source={{ uri }}
        style={[{ width: innerWidth, height: h, marginLeft: offset }, imageStyle]}
        resizeMode={resizeMode}
        onLoad={onLoad}
        onError={onError}
      />
    </View>
  );
}

function PhotoRevealModal({
  photo,
  loading,
  error,
  dollName,
  onSave,
  onMakeProfilePhoto,
  onClose,
  onRerun,
}: {
  photo: GeneratedPhoto | null;
  loading: boolean;
  error: string | null;
  dollName: string;
  onSave: () => void;
  onMakeProfilePhoto?: (photo: GeneratedPhoto) => void;
  onClose: () => void;
  onRerun: (promptPatch: string) => void;
}) {
  const [imageReady, setImageReady] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const { width: revealViewportWidth, height: revealViewportHeight } = useWindowDimensions();
  const revealImageWidth = Math.min(360, Math.max(280, revealViewportWidth - 64));
  const revealImageHeight = Math.min(Math.round(revealImageWidth * 4 / 3), Math.round(revealViewportHeight * 0.66));
  // For combo photos: default to one portrait crop so the first thing the user
  // sees is an actual face, not a squeezed multi-view sheet.
  const [side, setSide] = useState<DiptychSide>('dressed');
  useEffect(() => {
    setImageReady(false);
    setImageError(null);
    setSide('dressed');
  }, [photo?.id, photo?.uri]);
  const isCombo = photo?.layer === 'combo';

  if (!photo && !loading && !error) return null;
  const canSave = !!photo && imageReady && !imageError;
  return (
    <View style={s.photoRevealOverlay}>
      <PolkaDots />
      <View style={s.photoRevealCard}>
        <View style={s.photoRevealTop}>
          <View>
            <Text style={s.catalogEyebrow}>Cotton Club Shoot</Text>
            <Text style={s.photoRevealTitle}>{loading ? 'Shooting...' : error ? 'Shoot needs help' : 'Save this photo?'}</Text>
          </View>
          <Pressable style={s.photoRevealClose} onPress={onClose}>
            <Ionicons name="close" size={20} color="#8D3162" />
          </Pressable>
        </View>

        <View style={[s.photoRevealFrame, { width: revealImageWidth, height: revealImageHeight }]}>
          {photo ? (
            <>
              {isCombo ? (
                <DiptychImage
                  uri={photo.uri}
                  side={side}
                  comboLayout={photo.comboLayout ?? 'auto'}
                  style={{ width: revealImageWidth - 24, height: revealImageHeight - 24, borderRadius: 16 }}
                  resizeMode="contain"
                  imageStyle={GENERATED_PHOTO_STAGE_STYLE}
                  onLoad={() => { setImageReady(true); setImageError(null); }}
                  onError={() => { setImageReady(false); setImageError('Image could not be loaded.'); }}
                />
              ) : (
                <Image
                  source={{ uri: photo.uri }}
                  style={[s.photoRevealImage, GENERATED_PHOTO_FIT_STYLE]}
                  onLoad={() => { setImageReady(true); setImageError(null); }}
                  onError={() => { setImageReady(false); setImageError('The generator returned an image URL, but the browser could not load it.'); }}
                />
              )}
              {!imageReady || imageError ? (
                <View style={s.photoRevealImageStatus}>
                  <Text style={s.photoRevealLoadingTxt}>
                    {imageError || 'Loading generated photo...'}
                  </Text>
                </View>
              ) : null}
            </>
          ) : (
            <View style={s.photoRevealLoading}>
              <Text style={s.photoRevealLoadingTxt}>{error ? error : 'Building Lucy’s new RPG portrait...'}</Text>
            </View>
          )}
        </View>

        {isCombo && photo && imageReady && !imageError ? (
          <View style={s.diptychToggleRow}>
            {COMBO_VIEW_ORDER.map(view => (
              <Pressable
                key={view}
                style={({ pressed }) => [s.diptychTab, side === view && s.diptychTabOn, pressed && s.pressed]}
                onPress={() => setSide(view)}>
                <Text style={[s.diptychTabTxt, side === view && s.diptychTabTxtOn]}>{comboSideLabel(view)}</Text>
              </Pressable>
            ))}
            <Pressable
              style={({ pressed }) => [s.diptychTab, side === 'full' && s.diptychTabOn, pressed && s.pressed]}
              onPress={() => setSide('full')}>
              <Text style={[s.diptychTabTxt, side === 'full' && s.diptychTabTxtOn]}>Sheet</Text>
            </Pressable>
          </View>
        ) : null}

        {photo ? (
          <>
            <Text style={s.photoRevealPrompt} numberOfLines={3}>
              {photo.promptPatch || 'Original equipped outfit prompt'}
            </Text>
            <View style={s.photoRevealActions}>
              <Pressable style={({ pressed }) => [s.photoRevealSecondary, pressed && s.pressed]} onPress={() => onRerun(GEN_RERUN_SUGGESTIONS[0])}>
                <Text style={s.photoRevealSecondaryTxt}>Rerun Cleaner</Text>
              </Pressable>
              <Pressable
                disabled={!canSave}
                style={({ pressed }) => [s.photoRevealPrimary, !canSave && s.photoRevealPrimaryOff, pressed && s.pressed]}
                onPress={onSave}>
                <Text style={s.photoRevealPrimaryTxt}>{canSave ? 'Save as Avatar' : 'Waiting for Image'}</Text>
              </Pressable>
            </View>
            <View style={s.photoRevealActions}>
              <Pressable
                disabled={!canSave}
                style={({ pressed }) => [s.photoRevealSecondary, !canSave && s.photoRevealPrimaryOff, pressed && s.pressed]}
                onPress={() => setCardOpen(true)}>
                <Text style={s.photoRevealSecondaryTxt}>Save / Share Card</Text>
              </Pressable>
              {onMakeProfilePhoto ? (
                <Pressable
                  disabled={!canSave}
                  style={({ pressed }) => [s.photoRevealSecondary, !canSave && s.photoRevealPrimaryOff, pressed && s.pressed]}
                  onPress={() => {
                    if (photo) onMakeProfilePhoto(photo);
                  }}>
                  <Text style={s.photoRevealSecondaryTxt}>Set Profile Photo</Text>
                </Pressable>
              ) : null}
            </View>
          </>
        ) : error ? (
          <View style={s.photoRevealActions}>
            <Pressable style={({ pressed }) => [s.photoRevealSecondary, pressed && s.pressed]} onPress={onClose}>
              <Text style={s.photoRevealSecondaryTxt}>Close</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [s.photoRevealPrimary, pressed && s.pressed]} onPress={() => onRerun(GEN_RERUN_SUGGESTIONS[2])}>
              <Text style={s.photoRevealPrimaryTxt}>Try Softer Prompt</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
      <ShareCardModal
        visible={cardOpen}
        photo={photo}
        dollName={dollName}
        side={side}
        onClose={() => setCardOpen(false)}
      />
    </View>
  );
}

function ShareCardModal({
  visible,
  photo,
  dollName,
  side,
  onClose,
}: {
  visible: boolean;
  photo: GeneratedPhoto | null;
  dollName: string;
  side: DiptychSide;
  onClose: () => void;
}) {
  const [cropMode, setCropMode] = useState<ShareCropMode>('portrait');
  const [shareSide, setShareSide] = useState<DiptychSide>(normalizeComboSide(side));
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  useEffect(() => {
    if (visible) {
      setCropMode('portrait');
      setShareSide(normalizeComboSide(side));
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
    }
  }, [visible, side]);
  if (!photo) return null;
  const cardW = cropMode === 'portrait' ? 300 : 260;
  const cardH = cropMode === 'portrait' ? 420 : 462;
  const share = () => {
    Share.share({
      title: `${dollName} Cotton Club card`,
      message: `${dollName}'s Cotton Club shoot card is ready.`,
      url: photo.uri,
    }).catch(() => {});
  };
  const saveCard = async () => {
    const card: TradingCardSave = {
      id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      photoId: photo.id,
      photoUri: photo.uri,
      dollName,
      side: photo.layer === 'combo' ? shareSide : 'full',
      cropMode,
      zoom,
      offsetX,
      offsetY,
      createdAt: new Date().toISOString(),
    };
    try {
      const raw = await AsyncStorage.getItem(TRADING_CARDS_KEY);
      const existing = raw ? JSON.parse(raw) : [];
      const cards = Array.isArray(existing) ? existing : [];
      await AsyncStorage.setItem(TRADING_CARDS_KEY, JSON.stringify([card, ...cards].slice(0, 80)));
      Alert.alert('Card saved', 'Saved this Cotton Club card layout to the app.');
      onClose();
    } catch {
      Alert.alert('Save failed', 'The card preview is still here, but it could not be saved locally.');
    }
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.shareOverlay}>
        <PolkaDots />
        <View style={s.sharePanel}>
          <View style={s.photoRevealTop}>
            <View>
              <Text style={s.catalogEyebrow}>Cotton Club Card</Text>
              <Text style={s.shareTitle}>Crop and share</Text>
            </View>
            <Pressable style={s.photoRevealClose} onPress={onClose}>
              <Ionicons name="close" size={20} color="#8D3162" />
            </Pressable>
          </View>
          <View style={s.shareCropTabs}>
            {photo.layer === 'combo' ? (
              COMBO_VIEW_ORDER.map(view => (
                <Pressable
                  key={view}
                  style={[s.diptychTab, shareSide === view && s.diptychTabOn]}
                  onPress={() => setShareSide(view)}>
                  <Text style={[s.diptychTabTxt, shareSide === view && s.diptychTabTxtOn]}>{comboSideLabel(view)}</Text>
                </Pressable>
              ))
            ) : (
              <View style={s.shareModeNotice}>
                <Text style={s.shareModeNoticeTxt}>This older photo has one view. New combo shoots save outfit and under views.</Text>
              </View>
            )}
          </View>
          <View style={s.shareCropTabs}>
            {(['portrait', 'vertical'] as ShareCropMode[]).map(mode => (
              <Pressable
                key={mode}
                style={[s.diptychTab, cropMode === mode && s.diptychTabOn]}
                onPress={() => setCropMode(mode)}>
                <Text style={[s.diptychTabTxt, cropMode === mode && s.diptychTabTxtOn]}>{mode}</Text>
              </Pressable>
            ))}
          </View>
          <View style={[s.tradingCard, { width: cardW, height: cardH }]}>
            <View style={[s.tradingImageWindow, { transform: [{ translateX: offsetX }, { translateY: offsetY }, { scale: zoom }] }]}>
              {photo.layer === 'combo' ? (
                <DiptychImage uri={photo.uri} side={shareSide} comboLayout={photo.comboLayout ?? 'auto'} style={{ width: cardW, height: cardH, borderRadius: 8 }} resizeMode="contain" imageStyle={GENERATED_PHOTO_FIT_STYLE} />
              ) : (
                <Image source={{ uri: photo.uri }} style={[s.tradingImage, GENERATED_PHOTO_FIT_STYLE]} />
              )}
            </View>
            <View style={s.cropBox} pointerEvents="none" />
            <Text style={s.tradingBrand}>Cotton Club</Text>
            <View style={s.tradingLowerThird}>
              <Text style={s.tradingName}>{dollName}</Text>
              <Text style={s.tradingMeta}>{photo.layer === 'combo' ? `${comboSideLabel(shareSide)} card` : 'Limited shoot card'}</Text>
            </View>
          </View>
          <Text style={s.shareLiveNote}>
            In-app cards can keep the hold-to-undress toggle. Shared cards export the selected side; a true Live Photo/GIF share needs a capture/video export pass.
          </Text>
          <View style={s.cropControlGrid}>
            <Pressable style={s.cropBtn} onPress={() => setOffsetY(y => y - 8)}><Text style={s.cropBtnTxt}>Up</Text></Pressable>
            <Pressable style={s.cropBtn} onPress={() => setOffsetX(x => x - 8)}><Text style={s.cropBtnTxt}>Left</Text></Pressable>
            <Pressable style={s.cropBtn} onPress={() => setZoom(z => Math.min(1.8, Number((z + 0.08).toFixed(2))))}><Text style={s.cropBtnTxt}>Zoom +</Text></Pressable>
            <Pressable style={s.cropBtn} onPress={() => setZoom(z => Math.max(0.75, Number((z - 0.08).toFixed(2))))}><Text style={s.cropBtnTxt}>Zoom -</Text></Pressable>
            <Pressable style={s.cropBtn} onPress={() => setOffsetX(x => x + 8)}><Text style={s.cropBtnTxt}>Right</Text></Pressable>
            <Pressable style={s.cropBtn} onPress={() => setOffsetY(y => y + 8)}><Text style={s.cropBtnTxt}>Down</Text></Pressable>
          </View>
          <View style={s.photoRevealActions}>
            <Pressable style={s.photoRevealSecondary} onPress={onClose}><Text style={s.photoRevealSecondaryTxt}>Exit</Text></Pressable>
            <Pressable style={s.photoRevealSecondary} onPress={share}><Text style={s.photoRevealSecondaryTxt}>Share</Text></Pressable>
            <Pressable style={s.photoRevealPrimary} onPress={saveCard}><Text style={s.photoRevealPrimaryTxt}>Save Card</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function CottonClubHome({
  day,
  level,
  tokens,
  economy,
  currentMapIndex,
  onPlayMap,
  onOpenStudio,
  onOpenCloset,
}: {
  day: number;
  level: number;
  tokens: number;
  economy: EconomyState;
  currentMapIndex: number;
  onPlayMap: () => void;
  onOpenStudio: () => void;
  onOpenCloset: () => void;
}) {
  const current = MAP_LEVELS[currentMapIndex] ?? MAP_LEVELS[0];
  const currentContract = CONTRACT_BACKGROUNDS[0];
  const completedWesternLevels = economy.completedMatchLevelIds.filter(id => id >= 1 && id <= MATCH_LEVELS.length).length;
  const contractProgress = Math.min(1, completedWesternLevels / MATCH_LEVELS.length);
  const denimCount = economy.materials.denim || 0;
  const threadCount = economy.materials.thread || 0;

  return (
    <LinearGradient colors={['#FFF8FC', '#DFF7EC', '#FFD45C']} style={s.homeRoot}>
      <View style={s.homeShell}>
        <View style={s.homeHeader}>
          <View>
            <Text style={s.homeEyebrow}>Cotton Club</Text>
            <Text style={s.homeTitle}>Build the next look</Text>
          </View>
          <View style={s.homeStats}>
            <Text style={s.homeStat}>Day {day}</Text>
            <Text style={s.homeStat}>Lv {level}</Text>
            <Text style={s.homeStat}>{tokens} IV</Text>
            <Text style={s.homeStat}>{economy.coins} Coins</Text>
          </View>
        </View>

        <View style={s.mapZone}>
          <ImageBackground
            source={currentContract.source}
            style={s.currentMapCard}
            imageStyle={s.currentMapCardImage}
            resizeMode="cover"
          >
            <LinearGradient colors={['rgba(17,10,6,0.12)', 'rgba(17,10,6,0.52)', 'rgba(17,10,6,0.88)']} style={s.currentMapShade}>
              <View style={s.currentMapCopy}>
                <Text style={s.mapKicker}>Active Contract</Text>
                <Text style={s.currentMapTitle}>{currentContract.title}</Text>
                <Text style={s.currentMapSub}>{currentContract.subtitle}</Text>
                <Text style={s.currentMapDesc}>
                  Clear western levels for inspiration, materials, and first-clear wardrobe pulls. Current level: {current.title}.
                </Text>
                <View style={s.contractProgressTrack}>
                  <View style={[s.contractProgressFill, { width: `${Math.max(8, contractProgress * 100)}%` }]} />
                </View>
                <Text style={s.contractProgressTxt}>{completedWesternLevels}/{MATCH_LEVELS.length} levels cleared</Text>
                <View style={s.homeMaterialRow}>
                  <View style={s.homeMaterialPill}><Text style={s.homeMaterialTxt}>Denim {denimCount}</Text></View>
                  <View style={s.homeMaterialPill}><Text style={s.homeMaterialTxt}>Thread {threadCount}</Text></View>
                  <View style={s.homeMaterialPill}><Text style={s.homeMaterialTxt}>Hype {economy.hype}</Text></View>
                </View>
                <View style={s.homeActionRow}>
                  <Pressable style={({ pressed }) => [s.playMapBtn, pressed && s.pressed]} onPress={onPlayMap}>
                    <Text style={s.playMapTxt}>Play Level</Text>
                  </Pressable>
                  <Pressable style={({ pressed }) => [s.studioMapBtn, pressed && s.pressed]} onPress={onOpenStudio}>
                    <Text style={s.studioMapTxt}>Studio</Text>
                  </Pressable>
                </View>
              </View>
              <View style={s.currentMapArtBadge}>
                <Text style={s.currentMapArtBadgeTxt}>Background Unlocked</Text>
              </View>
            </LinearGradient>
          </ImageBackground>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.mapRail}>
            {MAP_LEVELS.map((map, index) => {
              const state = index < currentMapIndex ? 'played' : index === currentMapIndex ? 'current' : 'locked';
              return (
                <Pressable
                  key={map.id}
                  disabled={state === 'locked'}
                  onPress={state === 'current' ? onPlayMap : undefined}
                  style={({ pressed }) => [
                    s.mapTile,
                    state === 'current' && s.mapTileCurrent,
                    state === 'locked' && s.mapTileLocked,
                    pressed && s.pressed,
                  ]}>
                  <View style={[s.mapTileArtWrap, index % 2 === 0 && s.mapTileArtWrapAlt]}>
                    <View style={s.mapMiniStage}>
                      <View style={s.mapMiniLight} />
                      <View style={s.mapMiniRack} />
                      <View style={[s.mapMiniCard, index % 3 === 1 && s.mapMiniCardGold]} />
                      <View style={[s.mapMiniCard, s.mapMiniCardBack]} />
                    </View>
                    {state === 'locked' ? <View style={s.mapTileShade} /> : null}
                    <View style={s.mapTileNum}>
                      <Text style={s.mapTileNumTxt}>{index + 1}</Text>
                    </View>
                  </View>
                  <Text style={s.mapTileTitle} numberOfLines={1}>{map.title}</Text>
                  <Text style={s.mapTileState}>{state === 'played' ? 'Played' : state === 'current' ? 'Next' : 'Locked'}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.contractRail}>
            {CONTRACT_BACKGROUNDS.map((contract, index) => {
              const unlocked = index === 0;
              return (
                <ImageBackground
                  key={contract.id}
                  source={contract.source}
                  style={[s.contractTile, !unlocked && s.contractTileLocked]}
                  imageStyle={s.contractTileImage}
                  resizeMode="cover"
                >
                  <LinearGradient colors={['rgba(14,8,5,0.02)', 'rgba(14,8,5,0.78)']} style={s.contractTileShade}>
                    <Text style={s.contractTileStatus}>{unlocked ? 'Unlocked' : 'Locked'}</Text>
                    <Text style={s.contractTileTitle} numberOfLines={1}>{contract.title}</Text>
                    <Text style={s.contractTileSub} numberOfLines={1}>{contract.subtitle}</Text>
                  </LinearGradient>
                </ImageBackground>
              );
            })}
          </ScrollView>
        </View>

        <View style={s.homeActions}>
          <Pressable style={({ pressed }) => [s.closetHomeBtn, pressed && s.pressed]} onPress={onOpenCloset}>
            <Text style={s.closetHomeKicker}>Your Closet</Text>
            <Text style={s.closetHomeTxt}>Open Drawer</Text>
          </Pressable>
        </View>
      </View>
    </LinearGradient>
  );
}

function CottonClubLaunch({ onPlay, onSettings }: { onPlay: () => void; onSettings: () => void }) {
  return (
    <LinearGradient colors={['#180C08', '#7B4A22', '#FFD45C']} style={s.launchRoot}>
      <View style={s.launchFrame}>
        <View style={s.launchLogoMark}>
          <Text style={s.launchLogoCC}>CC</Text>
        </View>
        <Text style={s.launchBrand}>Cotton Club</Text>
        <Text style={s.launchTagline}>Contracts, closets, campaigns</Text>
        <View style={s.launchLightRow}>
          {Array.from({ length: 18 }).map((_, index) => (
            <View key={index} style={[s.launchBulb, index % 3 === 0 && s.launchBulbOn]} />
          ))}
        </View>
        <Pressable style={({ pressed }) => [s.launchPrimaryBtn, pressed && s.pressed]} onPress={onPlay}>
          <Text style={s.launchPrimaryTxt}>Play</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [s.launchSecondaryBtn, pressed && s.pressed]} onPress={onSettings}>
          <Text style={s.launchSecondaryTxt}>Settings</Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

function CottonClubSettings({ onBack }: { onBack: () => void }) {
  return (
    <LinearGradient colors={['#FFF8FC', '#F7E7B8']} style={s.launchRoot}>
      <View style={s.settingsPanel}>
        <Text style={s.settingsTitle}>Settings</Text>
        <Text style={s.settingsCopy}>Music and effects controls are coming here next. For now, this keeps the launch flow ready.</Text>
        <Pressable style={({ pressed }) => [s.launchPrimaryBtn, pressed && s.pressed]} onPress={onBack}>
          <Text style={s.launchPrimaryTxt}>Back</Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

function CottonHudPill({
  icon,
  iconText,
  value,
  accent = '#FFD45C',
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  iconText?: string;
  value: string;
  accent?: string;
}) {
  return (
    <View style={s.cottonHudPill}>
      <View style={[s.cottonHudIconWell, { borderColor: accent }]}>
        {icon ? <Ionicons name={icon} size={20} color={accent} /> : <Text style={[s.cottonHudIconText, { color: accent }]}>{iconText}</Text>}
      </View>
      <Text style={s.cottonHudValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={s.cottonHudPlus}>+</Text>
    </View>
  );
}

function CottonTopHud({
  economy,
  tokens,
  level,
  activeDoll,
  onBack,
}: {
  economy: EconomyState;
  tokens: number;
  level: number;
  activeDoll: DollProfile;
  onBack: () => void;
}) {
  return (
    <View style={s.cottonHud}>
      <Pressable style={({ pressed }) => [s.cottonHudPortrait, pressed && s.pressed]} onPress={onBack}>
        {activeDoll.thumbnailUri ? (
          <Image source={{ uri: activeDoll.thumbnailUri }} style={s.cottonHudPortraitImage} />
        ) : (
          <LinearGradient colors={['#F3B37A', '#7B4A22']} style={s.cottonHudPortraitFallback}>
            <Ionicons name="person" size={34} color="#2B160C" />
          </LinearGradient>
        )}
        <View style={s.cottonHudLevelBadge}>
          <Text style={s.cottonHudLevelTxt}>{level}</Text>
        </View>
      </Pressable>
      <View style={s.cottonHudPillRail}>
        <CottonHudPill icon="cash" value={economy.coins.toLocaleString()} />
        <CottonHudPill iconText="THR" value={(economy.materials.thread || 0).toLocaleString()} accent="#D86BA7" />
        <CottonHudPill icon="diamond" value={tokens.toLocaleString()} accent="#6DEBFF" />
        <CottonHudPill icon="flame" value={compactHudNumber(economy.hype)} accent="#FF7A45" />
      </View>
      <Pressable style={({ pressed }) => [s.cottonHudMenuBtn, pressed && s.pressed]}>
        <Ionicons name="menu" size={26} color="#FFF9F0" />
      </Pressable>
    </View>
  );
}

function compactHudNumber(value: number) {
  if (value >= 1000000) return `${(value / 1000000).toFixed(value >= 10000000 ? 0 : 1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}K`;
  return value.toLocaleString();
}

const STUDIO_CATEGORY_RAIL: Array<{
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  matches: (recipe: StudioRecipe) => boolean;
}> = [
  { id: 'all', label: 'All', icon: 'apps-outline', matches: () => true },
  { id: 'dresses', label: 'Dresses', icon: 'woman-outline', matches: recipe => recipe.name.toLowerCase().includes('dress') },
  { id: 'tops', label: 'Tops', icon: 'shirt-outline', matches: recipe => recipe.slot === 'outfit' && !recipe.name.toLowerCase().includes('dress') && !recipe.name.toLowerCase().includes('jacket') },
  { id: 'bottoms', label: 'Bottoms', icon: 'body-outline', matches: recipe => recipe.slot === 'pants' },
  { id: 'outerwear', label: 'Outerwear', icon: 'layers-outline', matches: recipe => recipe.name.toLowerCase().includes('jacket') || recipe.name.toLowerCase().includes('vest') },
  { id: 'footwear', label: 'Footwear', icon: 'footsteps-outline', matches: recipe => recipe.slot === 'shoes' },
  { id: 'accessories', label: 'Accessories', icon: 'glasses-outline', matches: recipe => recipe.slot === 'accessory' && !recipe.name.toLowerCase().includes('bag') },
  { id: 'bags', label: 'Bags', icon: 'bag-handle-outline', matches: recipe => recipe.name.toLowerCase().includes('bag') || recipe.name.toLowerCase().includes('purse') },
];

type StudioLayerMode = 'outerwear' | 'underwear' | 'makeover';
type StudioEquipSlot = 'bra' | 'panty' | 'dress' | 'top' | 'bottom' | 'outerwear' | 'footwear' | 'hat' | 'hairStyle' | 'hairColor' | 'makeup' | 'accessory';
type StudioWardrobeCategory = {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
};
type StudioWardrobeItem = {
  id: string;
  name: string;
  categoryId: string;
  rarity: string;
  source: ImageSourcePropType;
  previewSource: ImageSourcePropType;
  fittedAvatarSource?: ImageSourcePropType;
  fittedLayerSource?: ImageSourcePropType;
  equipSlot?: StudioEquipSlot;
  ownedRecipeId?: string;
  unlockNote?: string;
  cutId?: string;
  materialId?: string;
  darkPreview?: boolean;
};

type ModelRigRecipe = {
  id: string;
  poseId: string;
  bodyType: string;
  skinTone: string;
  faceShape: string;
  eyes: {
    shape: string;
    color: string;
    lashes: string;
  };
  mouth: {
    lipShape: string;
    lipColor: string;
    teeth: string;
  };
  hair: {
    style: string;
    color: string;
  };
  makeup: string;
};

const LUCY_MODEL_RIG: ModelRigRecipe = {
  id: 'lucy',
  poseId: 'pose-01-front',
  bodyType: 'hourglass',
  skinTone: 'warm-light',
  faceShape: 'soft-heart',
  eyes: { shape: 'almond', color: 'hazel', lashes: 'soft-glam' },
  mouth: { lipShape: 'full', lipColor: 'rose-gloss', teeth: 'natural' },
  hair: { style: 'long-waves', color: 'bronde' },
  makeup: 'soft-glam',
};

const STUDIO_EQUIP_ORDER: StudioEquipSlot[] = ['bra', 'panty', 'dress', 'top', 'bottom', 'outerwear', 'footwear', 'hat', 'hairStyle', 'hairColor', 'makeup', 'accessory'];

const STUDIO_WARDROBE_CATEGORIES: Record<StudioLayerMode, StudioWardrobeCategory[]> = {
  outerwear: [
    { id: 'all', label: 'All', icon: 'apps-outline' },
    { id: 'dresses', label: 'Dresses', icon: 'woman-outline' },
    { id: 'tops', label: 'Tops', icon: 'shirt-outline' },
    { id: 'bottoms', label: 'Bottoms', icon: 'body-outline' },
    { id: 'outerwear', label: 'Layers', icon: 'layers-outline' },
    { id: 'footwear', label: 'Shoes', icon: 'footsteps-outline' },
    { id: 'hats', label: 'Hats', icon: 'sparkles-outline' },
  ],
  underwear: [
    { id: 'all', label: 'All', icon: 'apps-outline' },
    { id: 'bras', label: 'Bras', icon: 'heart-outline' },
    { id: 'panties', label: 'Panties', icon: 'ellipse-outline' },
    { id: 'lace', label: 'Lace', icon: 'flower-outline' },
    { id: 'sport', label: 'Sport', icon: 'barbell-outline' },
    { id: 'sleep', label: 'Sleep', icon: 'moon-outline' },
    { id: 'print', label: 'Prints', icon: 'sparkles-outline' },
  ],
  makeover: [
    { id: 'all', label: 'All', icon: 'apps-outline' },
    { id: 'pose', label: 'Pose', icon: 'body-outline' },
    { id: 'hair', label: 'Hair', icon: 'cut-outline' },
    { id: 'color', label: 'Color', icon: 'color-palette-outline' },
    { id: 'makeup', label: 'Makeup', icon: 'brush-outline' },
    { id: 'accessory', label: 'Acc', icon: 'ribbon-outline' },
  ],
};

const STUDIO_GARMENT_CUTS = {
  miniDress: { id: 'mini-dress', label: 'Mini Dress Cut' },
  tiedLongSleeve: { id: 'tied-long-sleeve', label: 'Tied Long Sleeve Cut' },
  daisyDukes: { id: 'daisy-dukes', label: 'Daisy Dukes Cut' },
  bootcutPants: { id: 'bootcut-pants', label: 'Bootcut Pants Cut' },
  miniSkirt: { id: 'mini-skirt', label: 'Mini Skirt Cut' },
  sportBra: { id: 'sport-bra', label: 'Sport Bra Cut' },
  laceBalconette: { id: 'lace-balconette', label: 'Lace Bra Cut' },
  boyshortPanty: { id: 'boyshort-panty', label: 'Boyshort Panty Cut' },
  stringPanty: { id: 'string-panty', label: 'String Panty Cut' },
  cowboyBoot: { id: 'cowboy-boot', label: 'Cowboy Boot Cut' },
  cowboyHat: { id: 'cowboy-hat', label: 'Cowboy Hat Cut' },
  westernVest: { id: 'western-vest', label: 'Western Vest Cut' },
} as const;

const STUDIO_MATERIALS = {
  cowPrint: { id: 'cow-print', label: 'Cow Print' },
  redPlaid: { id: 'red-plaid', label: 'Red Plaid' },
  denim: { id: 'denim', label: 'Denim' },
  blackLeather: { id: 'black-leather', label: 'Black Leather', dark: true },
  whiteLace: { id: 'white-lace', label: 'White Lace' },
  roseLace: { id: 'rose-lace', label: 'Rose Lace' },
  rhinestone: { id: 'rhinestone', label: 'Rhinestone' },
  satinPink: { id: 'satin-pink', label: 'Pink Satin' },
  midnight: { id: 'midnight', label: 'Midnight Black', dark: true },
  floral: { id: 'floral', label: 'Embroidered Floral' },
  metallicSilver: { id: 'metallic-silver', label: 'Metallic Silver' },
  suedeTan: { id: 'suede-tan', label: 'Tan Suede' },
  leopardAfterparty: { id: 'leopard-afterparty', label: 'Leopard Afterparty', dark: true },
  cherryPicnic: { id: 'cherry-picnic', label: 'Cherry Picnic' },
  lilacLoveLetter: { id: 'lilac-love-letter', label: 'Lilac Love Letter' },
  champagnePearl: { id: 'champagne-pearl', label: 'Champagne Pearl' },
  emeraldSatin: { id: 'emerald-satin', label: 'Emerald Satin', dark: true },
  crimsonVelvet: { id: 'crimson-velvet', label: 'Crimson Velvet', dark: true },
  mintClover: { id: 'mint-clover', label: 'Mint Clover' },
} as const;

type StudioMaterialTheme = {
  colors: [string, string, string];
  border: string;
  text: string;
  meta: string;
  dark?: boolean;
};

const STUDIO_MATERIAL_THEMES: Record<string, StudioMaterialTheme> = {
  'cow-print': { colors: ['#FFF9F0', '#F2EEE2', '#17110E'], border: '#2B160C', text: '#1B120E', meta: '#6B4E35' },
  'red-plaid': { colors: ['#3A1514', '#B9415F', '#1B120E'], border: '#F2D36B', text: '#FFF4D7', meta: '#FFD8A8', dark: true },
  denim: { colors: ['#D7E9F4', '#4F78A5', '#203D5D'], border: '#B7D4E9', text: '#FFF9F0', meta: '#D7E9F4', dark: true },
  'black-leather': { colors: ['#0F0C0B', '#2D2522', '#080605'], border: '#FFD45C', text: '#FFF9F0', meta: '#E5B47A', dark: true },
  'white-lace': { colors: ['#FFFFFF', '#FFF4D7', '#E8DED1'], border: '#E5B47A', text: '#2B160C', meta: '#8A5B2E' },
  'rose-lace': { colors: ['#FFF0F3', '#E8A2B4', '#F7C9D5'], border: '#B9415F', text: '#40131F', meta: '#8A3048' },
  rhinestone: { colors: ['#FFF9F0', '#F2D36B', '#A77922'], border: '#FFFFFF', text: '#2B160C', meta: '#6E4A23' },
  'satin-pink': { colors: ['#FFEAF0', '#F08CA9', '#C84B74'], border: '#FFF4D7', text: '#3A1421', meta: '#7B2846' },
  midnight: { colors: ['#0A0B10', '#272B36', '#06070A'], border: '#BFD7FF', text: '#FFF9F0', meta: '#C7D7F2', dark: true },
  floral: { colors: ['#183122', '#315D3D', '#D95545'], border: '#F2D36B', text: '#FFF9F0', meta: '#F5D6B8', dark: true },
  'metallic-silver': { colors: ['#FFFFFF', '#C5CED7', '#7D8996'], border: '#FFF9F0', text: '#1E252E', meta: '#40505E' },
  'suede-tan': { colors: ['#F2D1A4', '#A66D3F', '#5F371E'], border: '#FFD8A8', text: '#FFF9F0', meta: '#FFE5C0', dark: true },
  'leopard-afterparty': { colors: ['#0E0906', '#D49332', '#3A1D0B'], border: '#F2D36B', text: '#FFF9F0', meta: '#FFD8A8', dark: true },
  'cherry-picnic': { colors: ['#FFF8F3', '#D93D37', '#8F151E'], border: '#FFE4E4', text: '#401010', meta: '#B51F2A' },
  'lilac-love-letter': { colors: ['#F4E6FF', '#B985DB', '#7A4D9A'], border: '#F6D6FF', text: '#351947', meta: '#8056A0' },
  'champagne-pearl': { colors: ['#FFF7E7', '#E7C48B', '#B48A50'], border: '#FFF0C8', text: '#38220F', meta: '#876231' },
  'emerald-satin': { colors: ['#072318', '#118A62', '#6FE7B7'], border: '#8FF5C5', text: '#FFF9F0', meta: '#C8FFE6', dark: true },
  'crimson-velvet': { colors: ['#270006', '#8F0E1D', '#D95545'], border: '#FFB0A0', text: '#FFF9F0', meta: '#FFD1C8', dark: true },
  'mint-clover': { colors: ['#F5FFF7', '#A9E8C0', '#5AB879'], border: '#D7FFE1', text: '#123620', meta: '#3D8D55' },
  default: { colors: ['#FFF4D7', '#E5B47A', '#C88440'], border: '#4B3024', text: '#2B160C', meta: '#8A5B2E' },
};

function studioMaterialTheme(item?: StudioWardrobeItem): StudioMaterialTheme {
  if (!item?.materialId) return STUDIO_MATERIAL_THEMES.default;
  return STUDIO_MATERIAL_THEMES[item.materialId] || STUDIO_MATERIAL_THEMES.default;
}

function studioWardrobeTileNumber(item?: StudioWardrobeItem) {
  const rarityScore: Record<string, number> = {
    starter: 1,
    common: 5,
    uncommon: 10,
    rare: 15,
    epic: 25,
    legendary: 40,
  };
  return rarityScore[item?.rarity || 'common'] || 5;
}

function studioWardrobeTileTitle(item: StudioWardrobeItem) {
  const name = item.name.replace(/\bFit\b/g, '').trim();
  const lowerName = name.toLowerCase();
  const materialLabel = item.materialId
    ? Object.values(STUDIO_MATERIALS).find(material => material.id === item.materialId)?.label
    : undefined;
  const normalizedMaterial = materialLabel
    ?.replace('Midnight Black', 'Black')
    .replace('Metallic Silver', 'Silver')
    .replace('Tan Suede', 'Suede')
    .replace('Pink Satin', 'Rose Satin');
  const descriptor = normalizedMaterial || name
    .replace(/\b(Mini Dress|Tied Long Sleeve|Tie Top|Daisy Dukes|Mini Skirt|Bootcut Pants|Bootcut Jeans|Vest|Jacket|Boots|Cowboy Hat|Rodeo Hat|Sport Bra|Balconette|Boyshort Panty|String Panty|Set|Cami|Aviators|Bolo Tie|Bow Accessory)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  let type = 'Item';
  if (item.cutId === STUDIO_GARMENT_CUTS.miniDress.id || /mini dress|slip dress/.test(lowerName)) type = 'Mini Dress';
  else if (item.cutId === STUDIO_GARMENT_CUTS.tiedLongSleeve.id || /tied|tie top|snap shirt|cami/.test(lowerName)) type = /cami/.test(lowerName) ? 'Cami' : 'Tied Shirt';
  else if (item.cutId === STUDIO_GARMENT_CUTS.daisyDukes.id || /daisy dukes|shorts/.test(lowerName)) type = /shorts/.test(lowerName) ? 'Shorts' : 'Daisy Dukes';
  else if (item.cutId === STUDIO_GARMENT_CUTS.bootcutPants.id || /bootcut/.test(lowerName)) type = /jeans/.test(lowerName) ? 'Bootcut Jeans' : 'Bootcut Pants';
  else if (item.cutId === STUDIO_GARMENT_CUTS.miniSkirt.id || /skirt/.test(lowerName)) type = 'Mini Skirt';
  else if (item.cutId === STUDIO_GARMENT_CUTS.westernVest.id || /vest|jacket/.test(lowerName)) type = 'Jacket';
  else if (item.cutId === STUDIO_GARMENT_CUTS.cowboyBoot.id || /boot/.test(lowerName)) type = 'Boots';
  else if (item.cutId === STUDIO_GARMENT_CUTS.cowboyHat.id || /hat/.test(lowerName)) type = 'Hat';
  else if (item.cutId === STUDIO_GARMENT_CUTS.sportBra.id || /sport bra/.test(lowerName)) type = 'Sport Bra';
  else if (item.cutId === STUDIO_GARMENT_CUTS.laceBalconette.id || /balconette|bra/.test(lowerName)) type = 'Bra';
  else if (item.cutId === STUDIO_GARMENT_CUTS.boyshortPanty.id || /boyshort/.test(lowerName)) type = 'Boyshort';
  else if (item.cutId === STUDIO_GARMENT_CUTS.stringPanty.id || /string/.test(lowerName)) type = 'String Bottom';
  else if (/aviator/.test(lowerName)) type = 'Aviators';
  else if (/bolo/.test(lowerName)) type = 'Bolo Tie';
  else if (/bow/.test(lowerName)) type = 'Bow';
  const styleExtra = /light wash denim vest|denim vest/.test(lowerName) ? ' Airbrush' : '';
  return descriptor ? `${type} - ${descriptor}${styleExtra}` : type;
}

type StudioVariantSeed = {
  id: string;
  name: string;
  categoryId: string;
  rarity: string;
  equipSlot: StudioEquipSlot;
  previewSource: ImageSourcePropType;
  cutId: string;
  materialId: keyof typeof STUDIO_MATERIALS;
  note?: string;
};

function studioRecipeIdFromName(name: string) {
  return `studio-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}

const STUDIO_FITTED_LAYER_BY_CUT: Record<string, ImageSourcePropType> = {
  [STUDIO_GARMENT_CUTS.miniDress.id]: STUDIO_FITTED_LAYER_ART.cowPrintDress,
  [STUDIO_GARMENT_CUTS.tiedLongSleeve.id]: STUDIO_FITTED_LAYER_ART.redFlannelShirt,
  [STUDIO_GARMENT_CUTS.daisyDukes.id]: STUDIO_FITTED_LAYER_ART.daisyDukes,
  [STUDIO_GARMENT_CUTS.bootcutPants.id]: STUDIO_FITTED_LAYER_ART.daisyDukes,
  [STUDIO_GARMENT_CUTS.miniSkirt.id]: STUDIO_FITTED_LAYER_ART.daisyDukes,
  [STUDIO_GARMENT_CUTS.sportBra.id]: STUDIO_FITTED_LAYER_ART.blackSportBra,
  [STUDIO_GARMENT_CUTS.laceBalconette.id]: STUDIO_FITTED_LAYER_ART.blackSportBra,
  [STUDIO_GARMENT_CUTS.boyshortPanty.id]: STUDIO_FITTED_LAYER_ART.blackBoyshortPanty,
  [STUDIO_GARMENT_CUTS.stringPanty.id]: STUDIO_FITTED_LAYER_ART.blackBoyshortPanty,
  [STUDIO_GARMENT_CUTS.cowboyBoot.id]: STUDIO_FITTED_LAYER_ART.cowboyBoots,
  [STUDIO_GARMENT_CUTS.cowboyHat.id]: STUDIO_FITTED_LAYER_ART.cowboyHat,
  [STUDIO_GARMENT_CUTS.westernVest.id]: STUDIO_FITTED_LAYER_ART.denimVest,
};

const STUDIO_VARIANT_FITTED_LAYER_ART: Record<string, ImageSourcePropType> = {
  'variant-plaid-mini-dress': STUDIO_GENERATED_FITTED_LAYER_ART.rubyPlaidMiniDress,
  'variant-denim-mini-dress': STUDIO_GENERATED_FITTED_LAYER_ART.sunsetDenimMiniDress,
  'variant-black-leather-mini-dress': STUDIO_GENERATED_FITTED_LAYER_ART.blackVelvetMiniDress,
  'variant-pink-satin-mini-dress': STUDIO_GENERATED_FITTED_LAYER_ART.roseSatinMiniDress,
  'variant-rhinestone-mini-dress': STUDIO_GENERATED_FITTED_LAYER_ART.midnightRhinestoneMiniDress,
  'variant-floral-mini-dress': STUDIO_GENERATED_FITTED_LAYER_ART.roseSatinMiniDress,
  'variant-silver-mini-dress': STUDIO_GENERATED_FITTED_LAYER_ART.silverStageMiniDress,
  'variant-leopard-afterparty-mini-dress': STUDIO_GENERATED_FITTED_LAYER_ART.blackVelvetMiniDress,
  'variant-cherry-picnic-mini-dress': STUDIO_GENERATED_FITTED_LAYER_ART.rubyPlaidMiniDress,
  'variant-denim-tied-shirt': STUDIO_GENERATED_FITTED_LAYER_ART.washedDenimTieTop,
  'variant-white-lace-tied-shirt': STUDIO_GENERATED_FITTED_LAYER_ART.rhinestoneWhiteTieTop,
  'variant-black-satin-tied-shirt': STUDIO_GENERATED_FITTED_LAYER_ART.blackSatinTieTop,
  'variant-floral-tied-shirt': STUDIO_GENERATED_FITTED_LAYER_ART.roseFloralTieTop,
  'variant-rhinestone-tied-shirt': STUDIO_GENERATED_FITTED_LAYER_ART.rhinestoneWhiteTieTop,
  'variant-lilac-love-letter-tied-shirt': STUDIO_GENERATED_FITTED_LAYER_ART.roseFloralTieTop,
  'variant-champagne-pearl-tied-shirt': STUDIO_GENERATED_FITTED_LAYER_ART.creamPearlSnapTieTop,
  'variant-black-leather-daisy-dukes': STUDIO_GENERATED_FITTED_LAYER_ART.blackLeatherShorts,
  'variant-cow-print-daisy-dukes': STUDIO_GENERATED_FITTED_LAYER_ART.cowhideDaisyDukes,
  'variant-rhinestone-daisy-dukes': STUDIO_GENERATED_FITTED_LAYER_ART.silverRhinestoneSkirt,
  'variant-floral-daisy-dukes': STUDIO_GENERATED_FITTED_LAYER_ART.cowhideDaisyDukes,
  'variant-pink-satin-mini-skirt': STUDIO_GENERATED_FITTED_LAYER_ART.pinkSatinMiniSkirt,
  'variant-black-leather-mini-skirt': STUDIO_GENERATED_FITTED_LAYER_ART.blackLeatherShorts,
  'variant-cow-print-mini-skirt': STUDIO_GENERATED_FITTED_LAYER_ART.cowhideDaisyDukes,
  'variant-rhinestone-bootcut-jeans': STUDIO_GENERATED_FITTED_LAYER_ART.indigoBootcutPants,
  'variant-black-bootcut-jeans': STUDIO_GENERATED_FITTED_LAYER_ART.midnightBootcutPants,
  'variant-leopard-bootcut-jeans': STUDIO_GENERATED_FITTED_LAYER_ART.midnightBootcutPants,
  'variant-mint-clover-mini-skirt': STUDIO_GENERATED_FITTED_LAYER_ART.pinkSatinMiniSkirt,
  'variant-cherry-picnic-daisy-dukes': STUDIO_GENERATED_FITTED_LAYER_ART.darkDenimDaisyDukes,
  'variant-emerald-satin-jacket': STUDIO_GENERATED_FITTED_LAYER_ART.blackMotoVest,
  'variant-crimson-velvet-jacket': STUDIO_GENERATED_FITTED_LAYER_ART.tanFringeJacket,
  'variant-white-sport-bra': STUDIO_GENERATED_FITTED_LAYER_ART.whiteSportBra,
  'variant-pink-sport-bra': STUDIO_GENERATED_FITTED_LAYER_ART.roseSportBra,
  'variant-cow-print-sport-bra': STUDIO_GENERATED_FITTED_LAYER_ART.cowPrintSportBra,
  'variant-rhinestone-sport-bra': STUDIO_GENERATED_FITTED_LAYER_ART.rhinestoneSportBra,
  'variant-white-lace-bra': STUDIO_GENERATED_FITTED_LAYER_ART.whiteSportBra,
  'variant-rose-lace-bra': STUDIO_GENERATED_FITTED_LAYER_ART.roseSportBra,
  'variant-black-lace-bra': STUDIO_GENERATED_FITTED_LAYER_ART.blackLaceBra,
  'variant-lilac-lace-balconette': STUDIO_GENERATED_FITTED_LAYER_ART.roseSportBra,
  'variant-champagne-pearl-balconette': STUDIO_GENERATED_FITTED_LAYER_ART.whiteSportBra,
  'variant-emerald-sport-bra': STUDIO_GENERATED_FITTED_LAYER_ART.cowPrintSportBra,
  'variant-white-boyshort': STUDIO_GENERATED_FITTED_LAYER_ART.whiteBoyshortPanty,
  'variant-rose-boyshort': STUDIO_GENERATED_FITTED_LAYER_ART.roseBoyshortPanty,
  'variant-cow-print-boyshort': STUDIO_GENERATED_FITTED_LAYER_ART.cowPrintBoyshortPanty,
  'variant-black-string-panty': STUDIO_GENERATED_FITTED_LAYER_ART.blackStringPanty,
  'variant-rose-string-panty': STUDIO_GENERATED_FITTED_LAYER_ART.roseBoyshortPanty,
  'variant-rhinestone-string-panty': STUDIO_GENERATED_FITTED_LAYER_ART.rhinestoneStringPanty,
  'variant-leopard-bikini-bottom': STUDIO_GENERATED_FITTED_LAYER_ART.cowPrintBoyshortPanty,
  'variant-crimson-velvet-string-bottom': STUDIO_GENERATED_FITTED_LAYER_ART.blackStringPanty,
};

function studioQueuedVariant(seed: StudioVariantSeed): StudioWardrobeItem {
  const material = STUDIO_MATERIALS[seed.materialId];
  const cutLabel = Object.values(STUDIO_GARMENT_CUTS).find(cut => cut.id === seed.cutId)?.label || seed.cutId;
  return {
    id: seed.id,
    name: seed.name,
    categoryId: seed.categoryId,
    rarity: seed.rarity,
    source: seed.previewSource,
    previewSource: STUDIO_PHOTO_TILE_ART[seed.id] || STUDIO_REBUILT_PREVIEW_ART[seed.id] || seed.previewSource,
    fittedLayerSource: STUDIO_VARIANT_FITTED_LAYER_ART[seed.id] || STUDIO_FITTED_LAYER_BY_CUT[seed.cutId],
    equipSlot: seed.equipSlot,
    ownedRecipeId: studioRecipeIdFromName(seed.name),
    cutId: seed.cutId,
    materialId: material.id,
    darkPreview: 'dark' in material && Boolean(material.dark),
    unlockNote: seed.note || `${cutLabel} + ${material.label} + thread`,
  };
}

type StudioFittedClosetSeed = {
  id: string;
  name: string;
  categoryId: string;
  rarity: string;
  equipSlot: StudioEquipSlot;
  previewSource: ImageSourcePropType;
  fittedLayerSource: ImageSourcePropType;
  cutId: string;
  materialId: string;
};

function studioUnlockedFittedVariant(seed: StudioFittedClosetSeed): StudioWardrobeItem {
  return {
    ...seed,
    source: seed.previewSource,
    previewSource: STUDIO_PHOTO_TILE_ART[seed.id] || STUDIO_REBUILT_PREVIEW_ART[seed.id] || STUDIO_GENERATED_PREVIEW_ART[seed.id] || seed.previewSource,
    fittedLayerSource: seed.fittedLayerSource,
    unlockNote: 'Fitted closet piece',
    darkPreview: seed.materialId === STUDIO_MATERIALS.blackLeather.id || seed.materialId === STUDIO_MATERIALS.midnight.id,
  };
}

const STUDIO_FITTED_OUTERWEAR_TEST_ITEMS: StudioWardrobeItem[] = ([
  { id: 'fit-sunset-denim-mini-dress', name: 'Sunset Denim Mini Dress', categoryId: 'dresses', rarity: 'rare', equipSlot: 'dress', previewSource: STUDIO_PRODUCT_ART.denimShirt, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.sunsetDenimMiniDress, cutId: STUDIO_GARMENT_CUTS.miniDress.id, materialId: STUDIO_MATERIALS.denim.id },
  { id: 'fit-ruby-plaid-mini-dress', name: 'Ruby Plaid Mini Dress', categoryId: 'dresses', rarity: 'uncommon', equipSlot: 'dress', previewSource: STUDIO_PRODUCT_ART.flannel, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.rubyPlaidMiniDress, cutId: STUDIO_GARMENT_CUTS.miniDress.id, materialId: STUDIO_MATERIALS.redPlaid.id },
  { id: 'fit-ivory-lace-mini-dress', name: 'Ivory Lace Mini Dress', categoryId: 'dresses', rarity: 'uncommon', equipSlot: 'dress', previewSource: STUDIO_PRODUCT_ART.cami, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.ivoryLaceMiniDress, cutId: STUDIO_GARMENT_CUTS.miniDress.id, materialId: STUDIO_MATERIALS.whiteLace.id },
  { id: 'fit-midnight-rhinestone-mini-dress', name: 'Midnight Rhinestone Mini Dress', categoryId: 'dresses', rarity: 'epic', equipSlot: 'dress', previewSource: STUDIO_PRODUCT_ART.badge, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.midnightRhinestoneMiniDress, cutId: STUDIO_GARMENT_CUTS.miniDress.id, materialId: STUDIO_MATERIALS.midnight.id },
  { id: 'fit-rose-satin-mini-dress', name: 'Rose Satin Mini Dress', categoryId: 'dresses', rarity: 'rare', equipSlot: 'dress', previewSource: STUDIO_PRODUCT_ART.cami, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.roseSatinMiniDress, cutId: STUDIO_GARMENT_CUTS.miniDress.id, materialId: STUDIO_MATERIALS.satinPink.id },
  { id: 'fit-silver-stage-mini-dress', name: 'Silver Stage Mini Dress', categoryId: 'dresses', rarity: 'epic', equipSlot: 'dress', previewSource: STUDIO_PRODUCT_ART.buckle, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.silverStageMiniDress, cutId: STUDIO_GARMENT_CUTS.miniDress.id, materialId: STUDIO_MATERIALS.metallicSilver.id },
  { id: 'fit-turquoise-rodeo-mini-dress', name: 'Turquoise Rodeo Mini Dress', categoryId: 'dresses', rarity: 'rare', equipSlot: 'dress', previewSource: STUDIO_PRODUCT_ART.cowPrint, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.turquoiseRodeoMiniDress, cutId: STUDIO_GARMENT_CUTS.miniDress.id, materialId: STUDIO_MATERIALS.cowPrint.id },
  { id: 'fit-black-velvet-mini-dress', name: 'Black Velvet Mini Dress', categoryId: 'dresses', rarity: 'rare', equipSlot: 'dress', previewSource: STUDIO_PRODUCT_ART.cowPrint, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.blackVelvetMiniDress, cutId: STUDIO_GARMENT_CUTS.miniDress.id, materialId: STUDIO_MATERIALS.blackLeather.id },
  { id: 'fit-washed-denim-tie-top', name: 'Washed Denim Tie Top', categoryId: 'tops', rarity: 'common', equipSlot: 'top', previewSource: STUDIO_PRODUCT_ART.denimShirt, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.washedDenimTieTop, cutId: STUDIO_GARMENT_CUTS.tiedLongSleeve.id, materialId: STUDIO_MATERIALS.denim.id },
  { id: 'fit-cream-pearl-snap-tie-top', name: 'Cream Pearl Snap Tie Top', categoryId: 'tops', rarity: 'uncommon', equipSlot: 'top', previewSource: STUDIO_PRODUCT_ART.westernShirt, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.creamPearlSnapTieTop, cutId: STUDIO_GARMENT_CUTS.tiedLongSleeve.id, materialId: STUDIO_MATERIALS.whiteLace.id },
  { id: 'fit-black-satin-tie-top', name: 'Black Satin Tie Top', categoryId: 'tops', rarity: 'rare', equipSlot: 'top', previewSource: STUDIO_PRODUCT_ART.westernShirt, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.blackSatinTieTop, cutId: STUDIO_GARMENT_CUTS.tiedLongSleeve.id, materialId: STUDIO_MATERIALS.midnight.id },
  { id: 'fit-rose-floral-tie-top', name: 'Rose Floral Tie Top', categoryId: 'tops', rarity: 'uncommon', equipSlot: 'top', previewSource: STUDIO_PRODUCT_ART.patch, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.roseFloralTieTop, cutId: STUDIO_GARMENT_CUTS.tiedLongSleeve.id, materialId: STUDIO_MATERIALS.floral.id },
  { id: 'fit-turquoise-tie-top', name: 'Turquoise Tie Top', categoryId: 'tops', rarity: 'uncommon', equipSlot: 'top', previewSource: STUDIO_PRODUCT_ART.blueBandana, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.turquoiseTieTop, cutId: STUDIO_GARMENT_CUTS.tiedLongSleeve.id, materialId: STUDIO_MATERIALS.denim.id },
  { id: 'fit-rhinestone-white-tie-top', name: 'Rhinestone White Tie Top', categoryId: 'tops', rarity: 'rare', equipSlot: 'top', previewSource: STUDIO_PRODUCT_ART.badge, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.rhinestoneWhiteTieTop, cutId: STUDIO_GARMENT_CUTS.tiedLongSleeve.id, materialId: STUDIO_MATERIALS.rhinestone.id },
  { id: 'fit-dark-denim-daisy-dukes', name: 'Dark Denim Daisy Dukes', categoryId: 'bottoms', rarity: 'common', equipSlot: 'bottom', previewSource: STUDIO_PRODUCT_ART.shorts, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.darkDenimDaisyDukes, cutId: STUDIO_GARMENT_CUTS.daisyDukes.id, materialId: STUDIO_MATERIALS.denim.id },
  { id: 'fit-cowhide-daisy-dukes', name: 'Cowhide Daisy Dukes', categoryId: 'bottoms', rarity: 'rare', equipSlot: 'bottom', previewSource: STUDIO_PRODUCT_ART.cowPrint, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.cowhideDaisyDukes, cutId: STUDIO_GARMENT_CUTS.daisyDukes.id, materialId: STUDIO_MATERIALS.cowPrint.id },
  { id: 'fit-black-leather-shorts', name: 'Black Leather Shorts', categoryId: 'bottoms', rarity: 'rare', equipSlot: 'bottom', previewSource: STUDIO_PRODUCT_ART.shorts, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.blackLeatherShorts, cutId: STUDIO_GARMENT_CUTS.daisyDukes.id, materialId: STUDIO_MATERIALS.blackLeather.id },
  { id: 'fit-pink-satin-mini-skirt', name: 'Pink Satin Mini Skirt', categoryId: 'bottoms', rarity: 'rare', equipSlot: 'bottom', previewSource: STUDIO_PRODUCT_ART.pinkMiniSkirt, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.pinkSatinMiniSkirt, cutId: STUDIO_GARMENT_CUTS.miniSkirt.id, materialId: STUDIO_MATERIALS.satinPink.id },
  { id: 'fit-silver-rhinestone-skirt', name: 'Silver Rhinestone Skirt', categoryId: 'bottoms', rarity: 'epic', equipSlot: 'bottom', previewSource: STUDIO_PRODUCT_ART.buckle, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.silverRhinestoneSkirt, cutId: STUDIO_GARMENT_CUTS.miniSkirt.id, materialId: STUDIO_MATERIALS.metallicSilver.id },
  { id: 'fit-red-plaid-mini-skirt', name: 'Red Plaid Mini Skirt', categoryId: 'bottoms', rarity: 'uncommon', equipSlot: 'bottom', previewSource: STUDIO_PRODUCT_ART.flannel, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.redPlaidMiniSkirt, cutId: STUDIO_GARMENT_CUTS.miniSkirt.id, materialId: STUDIO_MATERIALS.redPlaid.id },
  { id: 'fit-midnight-bootcut-pants', name: 'Midnight Bootcut Pants', categoryId: 'bottoms', rarity: 'uncommon', equipSlot: 'bottom', previewSource: STUDIO_PRODUCT_ART.blackJeans, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.midnightBootcutPants, cutId: STUDIO_GARMENT_CUTS.bootcutPants.id, materialId: STUDIO_MATERIALS.midnight.id },
  { id: 'fit-indigo-bootcut-pants', name: 'Indigo Bootcut Pants', categoryId: 'bottoms', rarity: 'common', equipSlot: 'bottom', previewSource: STUDIO_PRODUCT_ART.bootcutJeans, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.indigoBootcutPants, cutId: STUDIO_GARMENT_CUTS.bootcutPants.id, materialId: STUDIO_MATERIALS.denim.id },
  { id: 'fit-light-wash-denim-vest', name: 'Light Wash Denim Vest', categoryId: 'outerwear', rarity: 'uncommon', equipSlot: 'outerwear', previewSource: STUDIO_PRODUCT_ART.denimJacket, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.lightWashDenimVest, cutId: STUDIO_GARMENT_CUTS.westernVest.id, materialId: STUDIO_MATERIALS.denim.id },
  { id: 'fit-tan-fringe-jacket', name: 'Tan Fringe Jacket', categoryId: 'outerwear', rarity: 'rare', equipSlot: 'outerwear', previewSource: STUDIO_PRODUCT_ART.fringeJacket, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.tanFringeJacket, cutId: STUDIO_GARMENT_CUTS.westernVest.id, materialId: STUDIO_MATERIALS.suedeTan.id },
  { id: 'fit-black-moto-vest', name: 'Black Moto Vest', categoryId: 'outerwear', rarity: 'rare', equipSlot: 'outerwear', previewSource: STUDIO_PRODUCT_ART.denimJacket, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.blackMotoVest, cutId: STUDIO_GARMENT_CUTS.westernVest.id, materialId: STUDIO_MATERIALS.blackLeather.id },
  { id: 'fit-white-rhinestone-vest', name: 'White Rhinestone Vest', categoryId: 'outerwear', rarity: 'epic', equipSlot: 'outerwear', previewSource: STUDIO_PRODUCT_ART.denimJacket, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.whiteRhinestoneVest, cutId: STUDIO_GARMENT_CUTS.westernVest.id, materialId: STUDIO_MATERIALS.rhinestone.id },
  { id: 'fit-black-studded-boots', name: 'Black Studded Boots', categoryId: 'footwear', rarity: 'rare', equipSlot: 'footwear', previewSource: STUDIO_PRODUCT_ART.studdedBoot, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.blackStuddedBoots, cutId: STUDIO_GARMENT_CUTS.cowboyBoot.id, materialId: STUDIO_MATERIALS.blackLeather.id },
  { id: 'fit-white-rodeo-boots', name: 'White Rodeo Boots', categoryId: 'footwear', rarity: 'uncommon', equipSlot: 'footwear', previewSource: STUDIO_PRODUCT_ART.boot, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.whiteRodeoBoots, cutId: STUDIO_GARMENT_CUTS.cowboyBoot.id, materialId: STUDIO_MATERIALS.whiteLace.id },
  { id: 'fit-pink-cowgirl-boots', name: 'Pink Cowgirl Boots', categoryId: 'footwear', rarity: 'rare', equipSlot: 'footwear', previewSource: STUDIO_PRODUCT_ART.boot, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.pinkCowgirlBoots, cutId: STUDIO_GARMENT_CUTS.cowboyBoot.id, materialId: STUDIO_MATERIALS.satinPink.id },
  { id: 'fit-turquoise-cowgirl-boots', name: 'Turquoise Cowgirl Boots', categoryId: 'footwear', rarity: 'uncommon', equipSlot: 'footwear', previewSource: STUDIO_PRODUCT_ART.boot, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.turquoiseCowgirlBoots, cutId: STUDIO_GARMENT_CUTS.cowboyBoot.id, materialId: STUDIO_MATERIALS.denim.id },
  { id: 'fit-straw-cowboy-hat', name: 'Straw Cowboy Hat', categoryId: 'hats', rarity: 'common', equipSlot: 'hat', previewSource: STUDIO_PRODUCT_ART.hat, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.strawCowboyHat, cutId: STUDIO_GARMENT_CUTS.cowboyHat.id, materialId: STUDIO_MATERIALS.suedeTan.id },
  { id: 'fit-black-felt-cowboy-hat', name: 'Black Felt Cowboy Hat', categoryId: 'hats', rarity: 'rare', equipSlot: 'hat', previewSource: STUDIO_PRODUCT_ART.hat, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.blackFeltCowboyHat, cutId: STUDIO_GARMENT_CUTS.cowboyHat.id, materialId: STUDIO_MATERIALS.midnight.id },
  { id: 'fit-white-rodeo-hat', name: 'White Rodeo Hat', categoryId: 'hats', rarity: 'uncommon', equipSlot: 'hat', previewSource: STUDIO_PRODUCT_ART.hat, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.whiteRodeoHat, cutId: STUDIO_GARMENT_CUTS.cowboyHat.id, materialId: STUDIO_MATERIALS.whiteLace.id },
] satisfies StudioFittedClosetSeed[]).map(studioUnlockedFittedVariant);

const STUDIO_FITTED_UNDERWEAR_TEST_ITEMS: StudioWardrobeItem[] = ([
  { id: 'fit-white-sport-bra', name: 'White Sport Bra Fit', categoryId: 'bras', rarity: 'common', equipSlot: 'bra', previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.creamLaceSet, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.whiteSportBra, cutId: STUDIO_GARMENT_CUTS.sportBra.id, materialId: STUDIO_MATERIALS.whiteLace.id },
  { id: 'fit-rose-sport-bra', name: 'Rose Sport Bra Fit', categoryId: 'bras', rarity: 'common', equipSlot: 'bra', previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.roseLaceSet, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.roseSportBra, cutId: STUDIO_GARMENT_CUTS.sportBra.id, materialId: STUDIO_MATERIALS.roseLace.id },
  { id: 'fit-cow-print-sport-bra', name: 'Cow Print Sport Bra Fit', categoryId: 'bras', rarity: 'rare', equipSlot: 'bra', previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.cowPrintSet, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.cowPrintSportBra, cutId: STUDIO_GARMENT_CUTS.sportBra.id, materialId: STUDIO_MATERIALS.cowPrint.id },
  { id: 'fit-rhinestone-sport-bra', name: 'Rhinestone Sport Bra Fit', categoryId: 'bras', rarity: 'epic', equipSlot: 'bra', previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.blackSportSet, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.rhinestoneSportBra, cutId: STUDIO_GARMENT_CUTS.sportBra.id, materialId: STUDIO_MATERIALS.rhinestone.id },
  { id: 'fit-black-lace-bra', name: 'Black Lace Bra Fit', categoryId: 'bras', rarity: 'rare', equipSlot: 'bra', previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.blackSportSet, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.blackLaceBra, cutId: STUDIO_GARMENT_CUTS.laceBalconette.id, materialId: STUDIO_MATERIALS.midnight.id },
  { id: 'fit-white-boyshort-panty', name: 'White Boyshort Fit', categoryId: 'panties', rarity: 'common', equipSlot: 'panty', previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.creamLaceSet, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.whiteBoyshortPanty, cutId: STUDIO_GARMENT_CUTS.boyshortPanty.id, materialId: STUDIO_MATERIALS.whiteLace.id },
  { id: 'fit-rose-boyshort-panty', name: 'Rose Boyshort Fit', categoryId: 'panties', rarity: 'common', equipSlot: 'panty', previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.roseLaceSet, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.roseBoyshortPanty, cutId: STUDIO_GARMENT_CUTS.boyshortPanty.id, materialId: STUDIO_MATERIALS.roseLace.id },
  { id: 'fit-cow-print-boyshort-panty', name: 'Cow Print Boyshort Fit', categoryId: 'panties', rarity: 'rare', equipSlot: 'panty', previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.cowPrintSet, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.cowPrintBoyshortPanty, cutId: STUDIO_GARMENT_CUTS.boyshortPanty.id, materialId: STUDIO_MATERIALS.cowPrint.id },
  { id: 'fit-black-string-panty', name: 'Black String Panty Fit', categoryId: 'panties', rarity: 'rare', equipSlot: 'panty', previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.blackSportSet, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.blackStringPanty, cutId: STUDIO_GARMENT_CUTS.stringPanty.id, materialId: STUDIO_MATERIALS.midnight.id },
  { id: 'fit-rhinestone-string-panty', name: 'Rhinestone String Panty Fit', categoryId: 'panties', rarity: 'epic', equipSlot: 'panty', previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.redRodeoSet, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.rhinestoneStringPanty, cutId: STUDIO_GARMENT_CUTS.stringPanty.id, materialId: STUDIO_MATERIALS.rhinestone.id },
] satisfies StudioFittedClosetSeed[]).map(studioUnlockedFittedVariant);

const STUDIO_WARDROBE_ITEMS: Record<StudioLayerMode, StudioWardrobeItem[]> = {
  outerwear: [
    ...STUDIO_FITTED_OUTERWEAR_TEST_ITEMS,
    { id: 'layer-cow-print-dress', name: 'Cow Print Mini Dress', categoryId: 'dresses', rarity: 'rare', source: STUDIO_LAYER_ART.cowPrintDress, previewSource: STUDIO_PRODUCT_ART.cowPrint, fittedAvatarSource: STUDIO_FITTED_AVATAR_ART.cowPrintDress, fittedLayerSource: STUDIO_FITTED_LAYER_ART.cowPrintDress, equipSlot: 'dress', cutId: STUDIO_GARMENT_CUTS.miniDress.id, materialId: STUDIO_MATERIALS.cowPrint.id, ownedRecipeId: 'western-cow-print-dress' },
    { id: 'layer-rhinestone-slip-dress', name: 'Rhinestone Slip Dress', categoryId: 'dresses', rarity: 'rare', source: STUDIO_LAYER_ART.cowPrintDress, previewSource: STUDIO_PRODUCT_ART.badge, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.midnightRhinestoneMiniDress, equipSlot: 'dress', ownedRecipeId: studioRecipeIdFromName('Rhinestone Mini Dress'), cutId: STUDIO_GARMENT_CUTS.miniDress.id, materialId: STUDIO_MATERIALS.rhinestone.id, unlockNote: 'Mini Dress Cut + Rhinestone + thread' },
    ...[
      ['variant-plaid-mini-dress', 'Red Plaid Mini Dress', 'redPlaid', STUDIO_PRODUCT_ART.flannel, 'uncommon'],
      ['variant-denim-mini-dress', 'Denim Mini Dress', 'denim', STUDIO_PRODUCT_ART.denimShirt, 'uncommon'],
      ['variant-black-leather-mini-dress', 'Black Leather Mini Dress', 'blackLeather', STUDIO_PRODUCT_ART.cowPrint, 'rare'],
      ['variant-pink-satin-mini-dress', 'Pink Satin Mini Dress', 'satinPink', STUDIO_PRODUCT_ART.cami, 'rare'],
      ['variant-rhinestone-mini-dress', 'Rhinestone Mini Dress', 'rhinestone', STUDIO_PRODUCT_ART.badge, 'epic'],
      ['variant-floral-mini-dress', 'Floral Embroidered Mini Dress', 'floral', STUDIO_PRODUCT_ART.patch, 'rare'],
      ['variant-silver-mini-dress', 'Silver Metallic Mini Dress', 'metallicSilver', STUDIO_PRODUCT_ART.buckle, 'epic'],
      ['variant-leopard-afterparty-mini-dress', 'Leopard Afterparty Mini Dress', 'leopardAfterparty', STUDIO_PRODUCT_ART.cowPrint, 'rare'],
      ['variant-cherry-picnic-mini-dress', 'Cherry Picnic Mini Dress', 'cherryPicnic', STUDIO_PRODUCT_ART.flannel, 'uncommon'],
    ].map(([id, name, materialId, previewSource, rarity]) => studioQueuedVariant({
      id: id as string,
      name: name as string,
      categoryId: 'dresses',
      rarity: rarity as string,
      equipSlot: 'dress',
      previewSource: previewSource as ImageSourcePropType,
      cutId: STUDIO_GARMENT_CUTS.miniDress.id,
      materialId: materialId as keyof typeof STUDIO_MATERIALS,
    })),
    { id: 'layer-red-flannel-shirt', name: 'Red Plaid Tied Long Sleeve', categoryId: 'tops', rarity: 'common', source: STUDIO_LAYER_ART.redFlannelShirt, previewSource: STUDIO_PRODUCT_ART.flannel, fittedAvatarSource: STUDIO_FITTED_AVATAR_ART.redFlannelShirt, fittedLayerSource: STUDIO_FITTED_LAYER_ART.redFlannelShirt, equipSlot: 'top', cutId: STUDIO_GARMENT_CUTS.tiedLongSleeve.id, materialId: STUDIO_MATERIALS.redPlaid.id, ownedRecipeId: 'western-red-flannel-shirt' },
    ...[
      ['variant-denim-tied-shirt', 'Denim Tied Long Sleeve', 'denim', STUDIO_PRODUCT_ART.denimShirt, 'common'],
      ['variant-white-lace-tied-shirt', 'White Lace Tied Long Sleeve', 'whiteLace', STUDIO_PRODUCT_ART.cami, 'uncommon'],
      ['variant-black-satin-tied-shirt', 'Black Satin Tied Long Sleeve', 'midnight', STUDIO_PRODUCT_ART.westernShirt, 'rare'],
      ['variant-floral-tied-shirt', 'Floral Tied Long Sleeve', 'floral', STUDIO_PRODUCT_ART.patch, 'uncommon'],
      ['variant-rhinestone-tied-shirt', 'Rhinestone Tied Long Sleeve', 'rhinestone', STUDIO_PRODUCT_ART.badge, 'rare'],
      ['variant-lilac-love-letter-tied-shirt', 'Lilac Love Letter Tied Shirt', 'lilacLoveLetter', STUDIO_PRODUCT_ART.cami, 'uncommon'],
      ['variant-champagne-pearl-tied-shirt', 'Champagne Pearl Tied Shirt', 'champagnePearl', STUDIO_PRODUCT_ART.westernShirt, 'rare'],
    ].map(([id, name, materialId, previewSource, rarity]) => studioQueuedVariant({
      id: id as string,
      name: name as string,
      categoryId: 'tops',
      rarity: rarity as string,
      equipSlot: 'top',
      previewSource: previewSource as ImageSourcePropType,
      cutId: STUDIO_GARMENT_CUTS.tiedLongSleeve.id,
      materialId: materialId as keyof typeof STUDIO_MATERIALS,
    })),
    { id: 'layer-pearl-snap-shirt', name: 'Pearl Snap Shirt', categoryId: 'tops', rarity: 'uncommon', source: STUDIO_LAYER_ART.redFlannelShirt, previewSource: STUDIO_PRODUCT_ART.westernShirt, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.creamPearlSnapTieTop, equipSlot: 'top', ownedRecipeId: 'western-pearl-snap-shirt', cutId: STUDIO_GARMENT_CUTS.tiedLongSleeve.id, materialId: STUDIO_MATERIALS.whiteLace.id, unlockNote: 'Tied Long Sleeve Cut + Pearl Snap cloth + thread' },
    { id: 'layer-blue-lace-cami', name: 'Blue Lace Cami', categoryId: 'tops', rarity: 'common', source: STUDIO_LAYER_ART.redFlannelShirt, previewSource: STUDIO_PRODUCT_ART.cami, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.turquoiseTieTop, equipSlot: 'top', ownedRecipeId: 'western-lace-western-cami', cutId: STUDIO_GARMENT_CUTS.tiedLongSleeve.id, materialId: STUDIO_MATERIALS.denim.id, unlockNote: 'Cami Cut + Lace + thread' },
    { id: 'layer-daisy-dukes', name: 'Denim Daisy Dukes', categoryId: 'bottoms', rarity: 'common', source: STUDIO_LAYER_ART.daisyDukes, previewSource: STUDIO_PRODUCT_ART.shorts, fittedAvatarSource: STUDIO_FITTED_AVATAR_ART.daisyDukes, fittedLayerSource: STUDIO_FITTED_LAYER_ART.daisyDukes, equipSlot: 'bottom', cutId: STUDIO_GARMENT_CUTS.daisyDukes.id, materialId: STUDIO_MATERIALS.denim.id, ownedRecipeId: 'western-daisy-dukes' },
    ...[
      ['variant-black-leather-daisy-dukes', 'Black Leather Daisy Dukes', 'blackLeather', STUDIO_PRODUCT_ART.shorts, 'rare'],
      ['variant-cow-print-daisy-dukes', 'Cow Print Daisy Dukes', 'cowPrint', STUDIO_PRODUCT_ART.cowPrint, 'rare'],
      ['variant-rhinestone-daisy-dukes', 'Rhinestone Daisy Dukes', 'rhinestone', STUDIO_PRODUCT_ART.buckle, 'epic'],
      ['variant-floral-daisy-dukes', 'Floral Daisy Dukes', 'floral', STUDIO_PRODUCT_ART.patch, 'uncommon'],
      ['variant-pink-satin-mini-skirt', 'Pink Satin Mini Skirt', 'satinPink', STUDIO_PRODUCT_ART.cami, 'rare'],
      ['variant-black-leather-mini-skirt', 'Black Leather Mini Skirt', 'blackLeather', STUDIO_PRODUCT_ART.pocket, 'rare'],
      ['variant-cow-print-mini-skirt', 'Cow Print Mini Skirt', 'cowPrint', STUDIO_PRODUCT_ART.cowPrint, 'rare'],
      ['variant-rhinestone-bootcut-jeans', 'Rhinestone Bootcut Jeans', 'rhinestone', STUDIO_PRODUCT_ART.bootcutJeans, 'epic'],
      ['variant-black-bootcut-jeans', 'Black Bootcut Jeans', 'midnight', STUDIO_PRODUCT_ART.blackJeans, 'uncommon'],
      ['variant-leopard-bootcut-jeans', 'Leopard Bootcut Jeans', 'leopardAfterparty', STUDIO_PRODUCT_ART.blackJeans, 'rare'],
      ['variant-mint-clover-mini-skirt', 'Mint Clover Shorts', 'mintClover', STUDIO_PRODUCT_ART.shorts, 'uncommon'],
      ['variant-cherry-picnic-daisy-dukes', 'Cherry Picnic Daisy Dukes', 'cherryPicnic', STUDIO_PRODUCT_ART.shorts, 'uncommon'],
    ].map(([id, name, materialId, previewSource, rarity]) => studioQueuedVariant({
      id: id as string,
      name: name as string,
      categoryId: 'bottoms',
      rarity: rarity as string,
      equipSlot: 'bottom',
      previewSource: previewSource as ImageSourcePropType,
      cutId: (name as string).includes('Skirt') ? STUDIO_GARMENT_CUTS.miniSkirt.id : (name as string).includes('Jeans') ? STUDIO_GARMENT_CUTS.bootcutPants.id : STUDIO_GARMENT_CUTS.daisyDukes.id,
      materialId: materialId as keyof typeof STUDIO_MATERIALS,
    })),
    { id: 'layer-denim-mini-skirt', name: 'Denim Mini Skirt', categoryId: 'bottoms', rarity: 'common', source: STUDIO_LAYER_ART.daisyDukes, previewSource: STUDIO_PRODUCT_ART.pocket, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.pinkSatinMiniSkirt, equipSlot: 'bottom', ownedRecipeId: studioRecipeIdFromName('Denim Mini Skirt'), cutId: STUDIO_GARMENT_CUTS.miniSkirt.id, materialId: STUDIO_MATERIALS.denim.id, unlockNote: 'Mini Skirt Cut + Denim + thread' },
    { id: 'layer-denim-vest', name: 'Denim Vest', categoryId: 'outerwear', rarity: 'uncommon', source: STUDIO_LAYER_ART.denimVest, previewSource: STUDIO_PRODUCT_ART.denimJacket, fittedLayerSource: STUDIO_FITTED_LAYER_ART.denimVest, equipSlot: 'outerwear', ownedRecipeId: 'western-denim-jacket', unlockNote: 'Western Vest Cut + Denim + thread' },
    { id: 'layer-fringe-suede-jacket', name: 'Fringe Suede Jacket', categoryId: 'outerwear', rarity: 'rare', source: STUDIO_LAYER_ART.denimVest, previewSource: STUDIO_PRODUCT_ART.fringeJacket, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.tanFringeJacket, equipSlot: 'outerwear', ownedRecipeId: 'western-fringed-suede-jacket', cutId: STUDIO_GARMENT_CUTS.westernVest.id, materialId: STUDIO_MATERIALS.suedeTan.id, unlockNote: 'Western Vest Cut + Tan Suede + thread' },
    ...[
      ['variant-emerald-satin-jacket', 'Emerald Satin Jacket', 'emeraldSatin', STUDIO_PRODUCT_ART.denimJacket, 'rare'],
      ['variant-crimson-velvet-jacket', 'Crimson Velvet Jacket', 'crimsonVelvet', STUDIO_PRODUCT_ART.fringeJacket, 'epic'],
    ].map(([id, name, materialId, previewSource, rarity]) => studioQueuedVariant({
      id: id as string,
      name: name as string,
      categoryId: 'outerwear',
      rarity: rarity as string,
      equipSlot: 'outerwear',
      previewSource: previewSource as ImageSourcePropType,
      cutId: STUDIO_GARMENT_CUTS.westernVest.id,
      materialId: materialId as keyof typeof STUDIO_MATERIALS,
    })),
    { id: 'layer-cowboy-boots', name: 'Cowboy Boots', categoryId: 'footwear', rarity: 'uncommon', source: STUDIO_LAYER_ART.cowboyBoots, previewSource: STUDIO_PRODUCT_ART.boot, fittedAvatarSource: STUDIO_FITTED_AVATAR_ART.cowboyBoots, fittedLayerSource: STUDIO_FITTED_LAYER_ART.cowboyBoots, equipSlot: 'footwear', ownedRecipeId: 'western-cowboy-boot' },
    { id: 'layer-studded-ankle-boots', name: 'Studded Ankle Boots', categoryId: 'footwear', rarity: 'rare', source: STUDIO_LAYER_ART.cowboyBoots, previewSource: STUDIO_PRODUCT_ART.studdedBoot, fittedLayerSource: STUDIO_GENERATED_FITTED_LAYER_ART.blackStuddedBoots, equipSlot: 'footwear', ownedRecipeId: 'western-studded-black-boots', cutId: STUDIO_GARMENT_CUTS.cowboyBoot.id, materialId: STUDIO_MATERIALS.blackLeather.id, unlockNote: 'Cowboy Boot Cut + Black Leather + rhinestones' },
    { id: 'layer-cowboy-hat', name: 'Cowboy Hat', categoryId: 'hats', rarity: 'common', source: STUDIO_LAYER_ART.cowboyHat, previewSource: STUDIO_PRODUCT_ART.hat, fittedLayerSource: STUDIO_FITTED_LAYER_ART.cowboyHat, equipSlot: 'hat', ownedRecipeId: 'western-cowboy-hat' },
  ],
  underwear: [
    ...STUDIO_FITTED_UNDERWEAR_TEST_ITEMS,
    { id: 'layer-black-sport-bra', name: 'Black Sport Bra', categoryId: 'bras', rarity: 'common', source: STUDIO_LAYER_ART.blackSportSet, previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.blackSportSet, fittedLayerSource: STUDIO_FITTED_LAYER_ART.blackSportBra, equipSlot: 'bra', cutId: STUDIO_GARMENT_CUTS.sportBra.id, materialId: STUDIO_MATERIALS.midnight.id, darkPreview: true },
    { id: 'layer-black-boyshort-panty', name: 'Black Boyshort Panty', categoryId: 'panties', rarity: 'common', source: STUDIO_LAYER_ART.blackSportSet, previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.blackSportSet, fittedLayerSource: STUDIO_FITTED_LAYER_ART.blackBoyshortPanty, equipSlot: 'panty', cutId: STUDIO_GARMENT_CUTS.boyshortPanty.id, materialId: STUDIO_MATERIALS.midnight.id, darkPreview: true },
    ...[
      ['variant-white-sport-bra', 'White Sport Bra', 'whiteLace', STUDIO_UNDERWEAR_PRODUCT_ART.creamLaceSet, 'common', 'bra', STUDIO_GARMENT_CUTS.sportBra.id],
      ['variant-pink-sport-bra', 'Rose Sport Bra', 'roseLace', STUDIO_UNDERWEAR_PRODUCT_ART.roseLaceSet, 'common', 'bra', STUDIO_GARMENT_CUTS.sportBra.id],
      ['variant-cow-print-sport-bra', 'Cow Print Sport Bra', 'cowPrint', STUDIO_UNDERWEAR_PRODUCT_ART.cowPrintSet, 'rare', 'bra', STUDIO_GARMENT_CUTS.sportBra.id],
      ['variant-rhinestone-sport-bra', 'Rhinestone Sport Bra', 'rhinestone', STUDIO_PRODUCT_ART.badge, 'epic', 'bra', STUDIO_GARMENT_CUTS.sportBra.id],
      ['variant-white-lace-bra', 'White Lace Balconette', 'whiteLace', STUDIO_UNDERWEAR_PRODUCT_ART.creamLaceSet, 'uncommon', 'bra', STUDIO_GARMENT_CUTS.laceBalconette.id],
      ['variant-rose-lace-bra', 'Rose Lace Balconette', 'roseLace', STUDIO_UNDERWEAR_PRODUCT_ART.roseLaceSet, 'uncommon', 'bra', STUDIO_GARMENT_CUTS.laceBalconette.id],
      ['variant-black-lace-bra', 'Black Lace Balconette', 'midnight', STUDIO_UNDERWEAR_PRODUCT_ART.blackSportSet, 'rare', 'bra', STUDIO_GARMENT_CUTS.laceBalconette.id],
      ['variant-lilac-lace-balconette', 'Lilac Lace Balconette', 'lilacLoveLetter', STUDIO_UNDERWEAR_PRODUCT_ART.roseLaceSet, 'uncommon', 'bra', STUDIO_GARMENT_CUTS.laceBalconette.id],
      ['variant-champagne-pearl-balconette', 'Champagne Pearl Balconette', 'champagnePearl', STUDIO_UNDERWEAR_PRODUCT_ART.creamLaceSet, 'rare', 'bra', STUDIO_GARMENT_CUTS.laceBalconette.id],
      ['variant-emerald-sport-bra', 'Emerald Sport Bra', 'emeraldSatin', STUDIO_UNDERWEAR_PRODUCT_ART.blackSportSet, 'rare', 'bra', STUDIO_GARMENT_CUTS.sportBra.id],
      ['variant-white-boyshort', 'White Boyshort Panty', 'whiteLace', STUDIO_UNDERWEAR_PRODUCT_ART.creamLaceSet, 'common', 'panty', STUDIO_GARMENT_CUTS.boyshortPanty.id],
      ['variant-rose-boyshort', 'Rose Boyshort Panty', 'roseLace', STUDIO_UNDERWEAR_PRODUCT_ART.roseLaceSet, 'common', 'panty', STUDIO_GARMENT_CUTS.boyshortPanty.id],
      ['variant-cow-print-boyshort', 'Cow Print Boyshort Panty', 'cowPrint', STUDIO_UNDERWEAR_PRODUCT_ART.cowPrintSet, 'rare', 'panty', STUDIO_GARMENT_CUTS.boyshortPanty.id],
      ['variant-black-string-panty', 'Black String Panty', 'midnight', STUDIO_UNDERWEAR_PRODUCT_ART.blackSportSet, 'rare', 'panty', STUDIO_GARMENT_CUTS.stringPanty.id],
      ['variant-rose-string-panty', 'Rose String Panty', 'roseLace', STUDIO_UNDERWEAR_PRODUCT_ART.roseLaceSet, 'uncommon', 'panty', STUDIO_GARMENT_CUTS.stringPanty.id],
      ['variant-rhinestone-string-panty', 'Rhinestone String Panty', 'rhinestone', STUDIO_PRODUCT_ART.buckle, 'epic', 'panty', STUDIO_GARMENT_CUTS.stringPanty.id],
      ['variant-leopard-bikini-bottom', 'Leopard Bikini Bottom', 'leopardAfterparty', STUDIO_UNDERWEAR_PRODUCT_ART.cowPrintSet, 'rare', 'panty', STUDIO_GARMENT_CUTS.boyshortPanty.id],
      ['variant-crimson-velvet-string-bottom', 'Crimson Velvet String Bottom', 'crimsonVelvet', STUDIO_UNDERWEAR_PRODUCT_ART.redRodeoSet, 'epic', 'panty', STUDIO_GARMENT_CUTS.stringPanty.id],
    ].map(([id, name, materialId, previewSource, rarity, equipSlot, cutId]) => studioQueuedVariant({
      id: id as string,
      name: name as string,
      categoryId: equipSlot === 'bra' ? 'bras' : 'panties',
      rarity: rarity as string,
      equipSlot: equipSlot as StudioEquipSlot,
      previewSource: previewSource as ImageSourcePropType,
      cutId: cutId as string,
      materialId: materialId as keyof typeof STUDIO_MATERIALS,
    })),
    { id: 'layer-cream-lace-bra', name: 'White Lace Balconette', categoryId: 'bras', rarity: 'common', source: STUDIO_LAYER_ART.creamLaceSet, previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.creamLaceSet, fittedLayerSource: STUDIO_FITTED_LAYER_ART.blackSportBra, equipSlot: 'bra', ownedRecipeId: studioRecipeIdFromName('White Lace Balconette'), cutId: STUDIO_GARMENT_CUTS.laceBalconette.id, materialId: STUDIO_MATERIALS.whiteLace.id, unlockNote: 'Lace Bra Cut + White Lace + thread' },
    { id: 'layer-cream-lace-panty', name: 'White Boyshort Panty', categoryId: 'panties', rarity: 'common', source: STUDIO_LAYER_ART.creamLaceSet, previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.creamLaceSet, fittedLayerSource: STUDIO_FITTED_LAYER_ART.blackBoyshortPanty, equipSlot: 'panty', ownedRecipeId: studioRecipeIdFromName('White Boyshort Panty'), cutId: STUDIO_GARMENT_CUTS.boyshortPanty.id, materialId: STUDIO_MATERIALS.whiteLace.id, unlockNote: 'Boyshort Panty Cut + White Lace + thread' },
    { id: 'layer-rose-lace-bra', name: 'Rose Lace Balconette', categoryId: 'bras', rarity: 'uncommon', source: STUDIO_LAYER_ART.roseLaceSet, previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.roseLaceSet, fittedLayerSource: STUDIO_FITTED_LAYER_ART.blackSportBra, equipSlot: 'bra', ownedRecipeId: studioRecipeIdFromName('Rose Lace Balconette'), cutId: STUDIO_GARMENT_CUTS.laceBalconette.id, materialId: STUDIO_MATERIALS.roseLace.id, unlockNote: 'Lace Bra Cut + Rose Lace + thread' },
    { id: 'layer-rose-lace-panty', name: 'Rose Boyshort Panty', categoryId: 'panties', rarity: 'uncommon', source: STUDIO_LAYER_ART.roseLaceSet, previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.roseLaceSet, fittedLayerSource: STUDIO_FITTED_LAYER_ART.blackBoyshortPanty, equipSlot: 'panty', ownedRecipeId: studioRecipeIdFromName('Rose Boyshort Panty'), cutId: STUDIO_GARMENT_CUTS.boyshortPanty.id, materialId: STUDIO_MATERIALS.roseLace.id, unlockNote: 'Boyshort Panty Cut + Rose Lace + thread' },
    { id: 'layer-cream-lace-set', name: 'Cream Lace Set', categoryId: 'lace', rarity: 'common', source: STUDIO_LAYER_ART.creamLaceSet, previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.creamLaceSet },
    { id: 'layer-rose-lace-set', name: 'Rose Lace Set', categoryId: 'lace', rarity: 'uncommon', source: STUDIO_LAYER_ART.roseLaceSet, previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.roseLaceSet },
    { id: 'layer-black-sport-set', name: 'Black Sport Set', categoryId: 'sport', rarity: 'common', source: STUDIO_LAYER_ART.blackSportSet, previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.blackSportSet, fittedAvatarSource: STUDIO_FITTED_AVATAR_ART.blackSportSet, fittedLayerSource: STUDIO_FITTED_LAYER_ART.blackSportSet },
    { id: 'layer-red-rodeo-set', name: 'Red Rodeo Set', categoryId: 'lace', rarity: 'rare', source: STUDIO_LAYER_ART.redRodeoSet, previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.redRodeoSet },
    { id: 'layer-denim-sleep-set', name: 'Denim Sleep Set', categoryId: 'sleep', rarity: 'uncommon', source: STUDIO_LAYER_ART.denimSleepSet, previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.denimSleepSet },
    { id: 'layer-cow-print-set', name: 'Cow Print Set', categoryId: 'print', rarity: 'rare', source: STUDIO_LAYER_ART.cowPrintSet, previewSource: STUDIO_UNDERWEAR_PRODUCT_ART.cowPrintSet },
  ],
  makeover: [
    { id: 'template-pose-front', name: 'Front Pose', categoryId: 'pose', rarity: 'starter', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, fittedAvatarSource: LUCY_ANIMATED_AVATAR, unlockNote: 'Starter pose' },
    { id: 'template-pose-shoulder', name: 'Over Shoulder Pose', categoryId: 'pose', rarity: 'rare', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, unlockNote: 'Second pose template queued' },
    { id: 'template-hair-pixie', name: 'Pixie Cut', categoryId: 'hair', rarity: 'uncommon', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, unlockNote: 'Hair template' },
    { id: 'template-hair-long-waves', name: 'Long Waves', categoryId: 'hair', rarity: 'starter', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, fittedAvatarSource: LUCY_ANIMATED_AVATAR, equipSlot: 'hairStyle', unlockNote: 'Starter hair' },
    { id: 'template-hair-high-pony', name: 'High Ponytail', categoryId: 'hair', rarity: 'uncommon', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, equipSlot: 'hairStyle', unlockNote: 'Hair template queued' },
    { id: 'template-hair-bob', name: 'Glossy Bob', categoryId: 'hair', rarity: 'rare', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, equipSlot: 'hairStyle', unlockNote: 'Hair template queued' },
    { id: 'template-color-bronde', name: 'Bronde', categoryId: 'color', rarity: 'starter', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, fittedAvatarSource: LUCY_ANIMATED_AVATAR, equipSlot: 'hairColor', unlockNote: 'Starter color' },
    { id: 'template-color-raven', name: 'Raven Black', categoryId: 'color', rarity: 'uncommon', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, unlockNote: 'Hair color template' },
    { id: 'template-color-copper', name: 'Copper Red', categoryId: 'color', rarity: 'uncommon', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, equipSlot: 'hairColor', unlockNote: 'Hair color queued' },
    { id: 'template-color-ice-blonde', name: 'Ice Blonde', categoryId: 'color', rarity: 'rare', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, equipSlot: 'hairColor', unlockNote: 'Hair color queued' },
    { id: 'template-makeup-soft-glam', name: 'Soft Glam', categoryId: 'makeup', rarity: 'starter', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, fittedAvatarSource: LUCY_ANIMATED_AVATAR, equipSlot: 'makeup', unlockNote: 'Starter makeup' },
    { id: 'template-makeup-heavy-music', name: 'Heavy Music Glam', categoryId: 'makeup', rarity: 'rare', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, equipSlot: 'makeup', unlockNote: 'Bold makeup template' },
    { id: 'template-makeup-bronze-glow', name: 'Bronze Glow', categoryId: 'makeup', rarity: 'uncommon', source: LUCY_ANIMATED_AVATAR, previewSource: LUCY_ANIMATED_AVATAR, equipSlot: 'makeup', unlockNote: 'Makeup template queued' },
    { id: 'template-accessory-bow', name: 'Bow Accessory', categoryId: 'accessory', rarity: 'uncommon', source: LUCY_ANIMATED_AVATAR, previewSource: STUDIO_PRODUCT_ART.bandana, equipSlot: 'accessory', unlockNote: 'Accessory template' },
    { id: 'template-accessory-aviators', name: 'Aviators', categoryId: 'accessory', rarity: 'uncommon', source: LUCY_ANIMATED_AVATAR, previewSource: STUDIO_PRODUCT_ART.aviators, equipSlot: 'accessory', unlockNote: 'Accessory layer queued' },
    { id: 'template-accessory-bolo', name: 'Bolo Tie', categoryId: 'accessory', rarity: 'uncommon', source: LUCY_ANIMATED_AVATAR, previewSource: STUDIO_PRODUCT_ART.bolo, equipSlot: 'accessory', unlockNote: 'Accessory layer queued' },
  ],
};

function studioWardrobeItemOwned(item: StudioWardrobeItem, economy: EconomyState) {
  return item.ownedRecipeId ? economy.craftedItemIds.includes(item.ownedRecipeId) : true;
}

const STUDIO_ALL_WARDROBE_ITEMS = Object.values(STUDIO_WARDROBE_ITEMS).flat();

function studioItemById(id?: string) {
  return id ? STUDIO_ALL_WARDROBE_ITEMS.find(item => item.id === id) : undefined;
}

function studioItemCanEquip(item: StudioWardrobeItem) {
  return Boolean(item.equipSlot && studioFittedLayerSource(item));
}

function studioFittedLayerSource(item: StudioWardrobeItem) {
  return studioRegeneratedFittedLayerSource(item.id) || item.fittedLayerSource;
}

function equipStudioItemBySlot(equipped: Partial<Record<StudioEquipSlot, string>>, item: StudioWardrobeItem) {
  if (!studioItemCanEquip(item) || !item.equipSlot) return equipped;
  const next = { ...equipped };
  if (item.equipSlot === 'dress') {
    delete next.top;
    delete next.bottom;
    delete next.outerwear;
  }
  if (item.equipSlot === 'top' || item.equipSlot === 'bottom' || item.equipSlot === 'outerwear') {
    delete next.dress;
  }
  if (item.equipSlot === 'bra' || item.equipSlot === 'panty') {
    delete next.dress;
    delete next.top;
    delete next.bottom;
    delete next.outerwear;
  }
  next[item.equipSlot] = item.id;
  return next;
}

function studioRecipeVisualKind(recipe?: StudioRecipe) {
  const name = recipe?.name.toLowerCase() || '';
  if (name.includes('dress')) return 'dress';
  if (name.includes('jacket') || name.includes('vest')) return 'outerwear';
  if (name.includes('boot')) return 'boots';
  if (name.includes('short') || recipe?.slot === 'pants') return 'bottoms';
  if (name.includes('hat')) return 'hat';
  if (name.includes('bag') || name.includes('purse')) return 'bag';
  if (recipe?.slot === 'accessory') return 'accessory';
  return 'top';
}

function studioRecipeArtSource(recipe?: StudioRecipe): ImageSourcePropType {
  const name = recipe?.name.toLowerCase() || '';
  if (name.includes('studded') && name.includes('boot')) return STUDIO_PRODUCT_ART.studdedBoot;
  if (name.includes('boot')) return STUDIO_PRODUCT_ART.boot;
  if (name.includes('hat')) return STUDIO_PRODUCT_ART.hat;
  if (name.includes('badge')) return STUDIO_PRODUCT_ART.badge;
  if (name.includes('aviator')) return STUDIO_PRODUCT_ART.aviators;
  if (name.includes('buckle')) return STUDIO_PRODUCT_ART.buckle;
  if (name.includes('bolo')) return STUDIO_PRODUCT_ART.bolo;
  if (name.includes('bag') || name.includes('purse')) return STUDIO_PRODUCT_ART.purse;
  if (name.includes('bandana')) return name.includes('silk') ? STUDIO_PRODUCT_ART.blueBandana : STUDIO_PRODUCT_ART.bandana;
  if (name.includes('fringed') || name.includes('suede')) return STUDIO_PRODUCT_ART.fringeJacket;
  if (name.includes('vest')) return STUDIO_PRODUCT_ART.denimJacket;
  if (name.includes('jacket')) return STUDIO_PRODUCT_ART.denimJacket;
  if (name.includes('cami')) return STUDIO_PRODUCT_ART.cami;
  if (name.includes('pearl') || name.includes('shirt')) return name.includes('flannel') || name.includes('red') ? STUDIO_PRODUCT_ART.flannel : STUDIO_PRODUCT_ART.westernShirt;
  if (name.includes('bootcut') || name.includes('jeans')) return name.includes('black') ? STUDIO_PRODUCT_ART.blackJeans : STUDIO_PRODUCT_ART.bootcutJeans;
  if (name.includes('skirt')) {
    if (name.includes('black')) return STUDIO_PRODUCT_ART.blackMiniSkirt;
    if (name.includes('pink')) return STUDIO_PRODUCT_ART.pinkMiniSkirt;
    if (name.includes('cow print')) return STUDIO_PRODUCT_ART.cowPrint;
    return STUDIO_PRODUCT_ART.pocket;
  }
  if (name.includes('short') || name.includes('dukes')) return STUDIO_PRODUCT_ART.shorts;
  if (name.includes('cow print')) return STUDIO_PRODUCT_ART.cowPrint;
  return STUDIO_PRODUCT_ART.flannel;
}

function StudioProductArt({ recipe, size = 'small' }: { recipe?: StudioRecipe; size?: 'small' | 'large' }) {
  const large = size === 'large';
  return (
    <View style={[s.productArt, large && s.productArtLarge]}>
      <Image source={studioRecipeArtSource(recipe)} style={s.productArtImage} resizeMode="contain" />
    </View>
  );
}

function AvatarWallpaperPlayScreen({
  economy,
  tokens,
  level,
  activeDoll,
  onBack,
  onContracts,
  onPlayMatch,
  onOpenStudio,
}: {
  economy: EconomyState;
  tokens: number;
  level: number;
  activeDoll: DollProfile;
  onBack: () => void;
  onContracts: () => void;
  onPlayMatch: () => void;
  onOpenStudio: () => void;
}) {
  const [layerMode, setLayerMode] = useState<StudioLayerMode>('outerwear');
  const [selectedCategoryId, setSelectedCategoryId] = useState(STUDIO_WARDROBE_CATEGORIES.outerwear[0].id);
  const [selectedItemId, setSelectedItemId] = useState(STUDIO_WARDROBE_ITEMS.outerwear[0].id);
  const [equippedSlots, setEquippedSlots] = useState<Partial<Record<StudioEquipSlot, string>>>({
    top: 'layer-red-flannel-shirt',
    bottom: 'layer-daisy-dukes',
    footwear: 'layer-cowboy-boots',
  });
  const [cameraMode, setCameraMode] = useState(false);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [backgroundId, setBackgroundId] = useState<keyof typeof CONTRACT_BACKGROUND_IMAGES>('winter');
  const [avatarZoom, setAvatarZoom] = useState(1);
  const [avatarOffset, setAvatarOffset] = useState({ x: 0, y: 0 });
  const [avatarRotation, setAvatarRotation] = useState(0);
  const avatarZoomRef = useRef(1);
  const avatarOffsetRef = useRef({ x: 0, y: 0 });
  const avatarRotationRef = useRef(0);
  const blinkOpacity = useRef(new Animated.Value(0)).current;
  const mouthOpenness = useRef(new Animated.Value(0)).current;
  const hairIdle = useRef(new Animated.Value(0)).current;
  const breathScale = useRef(new Animated.Value(1)).current;
  const pinchStartDistanceRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef(1);
  const gestureStartCenterRef = useRef<{ x: number; y: number } | null>(null);
  const gestureStartOffsetRef = useRef({ x: 0, y: 0 });
  const gestureStartAngleRef = useRef<number | null>(null);
  const gestureStartRotationRef = useRef(0);
  const readTwoFingerGesture = (touches: Array<{ pageX: number; pageY: number }>) => {
    const dx = touches[1].pageX - touches[0].pageX;
    const dy = touches[1].pageY - touches[0].pageY;
    return {
      center: {
        x: (touches[0].pageX + touches[1].pageX) / 2,
        y: (touches[0].pageY + touches[1].pageY) / 2,
      },
      distance: Math.hypot(dx, dy),
      angle: Math.atan2(dy, dx),
    };
  };
  const avatarPinchResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: event => event.nativeEvent.touches.length >= 2,
    onMoveShouldSetPanResponder: event => event.nativeEvent.touches.length >= 2,
    onPanResponderGrant: event => {
      const touches = event.nativeEvent.touches;
      if (touches.length < 2) return;
      const gesture = readTwoFingerGesture(touches);
      pinchStartDistanceRef.current = gesture.distance;
      pinchStartZoomRef.current = avatarZoomRef.current;
      gestureStartCenterRef.current = gesture.center;
      gestureStartOffsetRef.current = avatarOffsetRef.current;
      gestureStartAngleRef.current = gesture.angle;
      gestureStartRotationRef.current = avatarRotationRef.current;
    },
    onPanResponderMove: event => {
      const touches = event.nativeEvent.touches;
      const startDistance = pinchStartDistanceRef.current;
      if (touches.length < 2 || !startDistance) return;
      const gesture = readTwoFingerGesture(touches);
      const nextZoom = clampValue(pinchStartZoomRef.current * (gesture.distance / startDistance), 0.72, 2.6);
      const startCenter = gestureStartCenterRef.current || gesture.center;
      const startOffset = gestureStartOffsetRef.current;
      const nextOffset = {
        x: clampValue(startOffset.x + gesture.center.x - startCenter.x, -170, 170),
        y: clampValue(startOffset.y + gesture.center.y - startCenter.y, -220, 220),
      };
      const startAngle = gestureStartAngleRef.current ?? gesture.angle;
      const nextRotation = clampValue(gestureStartRotationRef.current + (gesture.angle - startAngle) * (180 / Math.PI), -18, 18);
      avatarZoomRef.current = nextZoom;
      avatarOffsetRef.current = nextOffset;
      avatarRotationRef.current = nextRotation;
      setAvatarZoom(nextZoom);
      setAvatarOffset(nextOffset);
      setAvatarRotation(nextRotation);
    },
    onPanResponderRelease: () => {
      pinchStartDistanceRef.current = null;
      pinchStartZoomRef.current = avatarZoomRef.current;
      gestureStartCenterRef.current = null;
      gestureStartAngleRef.current = null;
      gestureStartOffsetRef.current = avatarOffsetRef.current;
      gestureStartRotationRef.current = avatarRotationRef.current;
    },
    onPanResponderTerminate: () => {
      pinchStartDistanceRef.current = null;
      pinchStartZoomRef.current = avatarZoomRef.current;
      gestureStartCenterRef.current = null;
      gestureStartAngleRef.current = null;
      gestureStartOffsetRef.current = avatarOffsetRef.current;
      gestureStartRotationRef.current = avatarRotationRef.current;
    },
  })).current;
  useEffect(() => {
    let alive = true;
    let blinkTimer: ReturnType<typeof setTimeout> | undefined;
    let mouthTimer: ReturnType<typeof setTimeout> | undefined;

    const scheduleBlink = () => {
      blinkTimer = setTimeout(() => {
        if (!alive) return;
        Animated.sequence([
          Animated.timing(blinkOpacity, { toValue: 1, duration: 64, useNativeDriver: true }),
          Animated.timing(blinkOpacity, { toValue: 0, duration: 118, useNativeDriver: true }),
        ]).start(() => {
          if (alive) scheduleBlink();
        });
      }, 2600 + Math.random() * 4200);
    };

    const scheduleMouth = () => {
      mouthTimer = setTimeout(() => {
        if (!alive) return;
        Animated.sequence([
          Animated.timing(mouthOpenness, { toValue: 1, duration: 130, useNativeDriver: true }),
          Animated.delay(120),
          Animated.timing(mouthOpenness, { toValue: 0, duration: 170, useNativeDriver: true }),
        ]).start(() => {
          if (alive) scheduleMouth();
        });
      }, 11000 + Math.random() * 9000);
    };

    Animated.loop(Animated.sequence([
      Animated.timing(hairIdle, { toValue: 1, duration: 2600, useNativeDriver: true }),
      Animated.timing(hairIdle, { toValue: 0, duration: 3000, useNativeDriver: true }),
    ])).start();
    Animated.loop(Animated.sequence([
      Animated.timing(breathScale, { toValue: 1.012, duration: 1800, useNativeDriver: true }),
      Animated.timing(breathScale, { toValue: 1, duration: 2100, useNativeDriver: true }),
    ])).start();
    scheduleBlink();
    scheduleMouth();

    return () => {
      alive = false;
      if (blinkTimer) clearTimeout(blinkTimer);
      if (mouthTimer) clearTimeout(mouthTimer);
      blinkOpacity.stopAnimation();
      mouthOpenness.stopAnimation();
      hairIdle.stopAnimation();
      breathScale.stopAnimation();
    };
  }, [blinkOpacity, breathScale, hairIdle, mouthOpenness]);
  const activeCategories = STUDIO_WARDROBE_CATEGORIES[layerMode];
  const activeItems = STUDIO_WARDROBE_ITEMS[layerMode];
  const selectedCategory = activeCategories.find(category => category.id === selectedCategoryId) || activeCategories[0];
  const selectedItems = activeItems.filter(item => selectedCategory.id === 'all' || item.categoryId === selectedCategory.id);
  const previewItems = selectedItems;
  const selectedItem = selectedItems.find(item => item.id === selectedItemId) || previewItems[0] || activeItems[0];
  const switchStudioLayerMode = (mode: StudioLayerMode) => {
    setLayerMode(mode);
    const nextCategory = STUDIO_WARDROBE_CATEGORIES[mode][0];
    const nextItem = STUDIO_WARDROBE_ITEMS[mode][0];
    setSelectedCategoryId(nextCategory.id);
    setSelectedItemId(nextItem.id);
  };
  const equippedItems = STUDIO_EQUIP_ORDER
    .map(slot => studioItemById(equippedSlots[slot]))
    .filter((item): item is StudioWardrobeItem => Boolean(item && studioFittedLayerSource(item)));
  const visibleEquippedItems = equippedItems.filter(item => {
    if (layerMode !== 'underwear') return true;
    return item.equipSlot === 'bra' || item.equipSlot === 'panty' || item.equipSlot === 'hairStyle' || item.equipSlot === 'hairColor' || item.equipSlot === 'makeup' || item.equipSlot === 'accessory';
  });
  const avatarRigTransform = [
    { translateX: 18 },
    { translateX: avatarOffset.x },
    { translateY: avatarOffset.y },
    { rotate: `${avatarRotation}deg` },
    { scale: Animated.multiply(breathScale, avatarZoom) },
  ];
  const hairIdleOpacity = hairIdle.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.5] });

  return (
    <ImageBackground
      source={CONTRACT_BACKGROUND_IMAGES[backgroundId]}
      style={s.avatarWallpaperRoot}
      imageStyle={s.liveStudioBackgroundImage}
      resizeMode="cover">
      <LinearGradient colors={['rgba(12,8,6,0.68)', 'rgba(43,22,12,0.18)', 'rgba(10,7,5,0.82)']} style={s.liveStudioBackdropShade}>
        <View style={s.liveStudioMainStage}>
          {!cameraMode ? (
          <Pressable style={({ pressed }) => [s.liveStudioProfileBtn, pressed && s.pressed]} onPress={onBack}>
            {activeDoll.thumbnailUri ? (
              <Image source={{ uri: activeDoll.thumbnailUri }} style={s.liveStudioProfileImage} />
            ) : (
              <LinearGradient colors={['#F3B37A', '#7B4A22']} style={s.liveStudioProfileFallback}>
                <Ionicons name="person" size={22} color="#2B160C" />
              </LinearGradient>
            )}
            <View style={s.liveStudioProfileLevelBadge}>
              <Text style={s.liveStudioProfileLevelTxt}>{level}</Text>
            </View>
          </Pressable>
          ) : null}
          <Pressable
            style={({ pressed }) => [s.liveStudioCameraBtn, pressed && s.pressed]}
            onPress={() => setCameraMode(value => !value)}>
            <Ionicons name={cameraMode ? 'albums-outline' : 'camera-outline'} size={19} color="#2B160C" />
          </Pressable>
          <View style={s.liveStudioStageCopy}>
            <View style={s.liveStudioBodyRow}>
              <View style={[s.liveAvatarStageCard, cameraMode && s.liveAvatarStageCardCamera]} {...avatarPinchResponder.panHandlers}>
                <Animated.View pointerEvents="none" style={[s.liveAvatarRig, { transform: avatarRigTransform }]}>
                  <Image source={LUCY_ANIMATED_AVATAR} style={s.liveAvatarImage} resizeMode="contain" />
                  <Animated.Image source={STUDIO_MODEL_RIG_ART.lucy.pose01.blinkClosedPatch} style={[s.liveAvatarRigOverlay, { opacity: blinkOpacity }]} resizeMode="contain" />
                  <Animated.Image source={STUDIO_MODEL_RIG_ART.lucy.pose01.hairIdleHighlight} style={[s.liveAvatarRigOverlay, { opacity: hairIdleOpacity }]} resizeMode="contain" />
                  <Animated.Image source={STUDIO_MODEL_RIG_ART.lucy.pose01.mouthSoftOpen} style={[s.liveAvatarRigOverlay, { opacity: mouthOpenness }]} resizeMode="contain" />
                  {visibleEquippedItems.map(item => (
                    <Image key={item.id} source={studioFittedLayerSource(item)!} style={s.liveAvatarGarmentLayer} resizeMode="contain" />
                  ))}
                </Animated.View>
                {cameraMode ? (
                  <View style={s.liveStudioCameraTools}>
                    <Pressable style={s.liveStudioCameraToolBtn}>
                      <Ionicons name="chevron-back" size={22} color="#FFF4D7" />
                    </Pressable>
                    <Pressable
                      style={s.liveStudioCameraToolBtn}
                      onPress={() => setBackgroundId(prev => prev === 'winter' ? 'jungle' : prev === 'jungle' ? 'space' : prev === 'space' ? 'neon' : 'winter')}>
                      <Ionicons name="image-outline" size={21} color="#FFF4D7" />
                    </Pressable>
                    <Pressable style={s.liveStudioCameraToolBtn}>
                      <Ionicons name="chevron-forward" size={22} color="#FFF4D7" />
                    </Pressable>
                  </View>
                ) : null}
                {!cameraMode ? (
                  <View style={[s.liveResourceDock, resourcesOpen && s.liveResourceDockOpen]}>
                    <Pressable
                      style={({ pressed }) => [s.liveResourceToggle, pressed && s.pressed]}
                      onPress={() => setResourcesOpen(value => !value)}>
                      <Ionicons name="diamond" size={16} color="#6DEBFF" />
                      <Ionicons name="flame" size={16} color="#FF7A45" />
                      <Ionicons name="cash" size={16} color="#FFD45C" />
                    </Pressable>
                    {resourcesOpen ? (
                      <View style={s.liveResourceList}>
                        <View style={s.liveResourceRow}>
                          <Ionicons name="diamond" size={16} color="#6DEBFF" />
                          <Text style={s.liveResourceValue} numberOfLines={1}>{tokens.toLocaleString()}</Text>
                        </View>
                        <View style={s.liveResourceRow}>
                          <Ionicons name="flame" size={16} color="#FF7A45" />
                          <Text style={s.liveResourceValue} numberOfLines={1}>{compactHudNumber(economy.hype)}</Text>
                        </View>
                        <View style={s.liveResourceRow}>
                          <Ionicons name="cash" size={16} color="#FFD45C" />
                          <Text style={s.liveResourceValue} numberOfLines={1}>{economy.coins.toLocaleString()}</Text>
                        </View>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </View>
            {!cameraMode ? (
              <View style={s.liveStudioBottomClosetShelf}>
                <View style={[s.liveStudioBottomCategoryDock, categoryMenuOpen && s.liveStudioBottomCategoryDockOpen]}>
                  <Pressable
                    style={({ pressed }) => [s.liveStudioMakeoverBadge, layerMode === 'makeover' && s.liveStudioMakeoverBadgeActive, pressed && s.pressed]}
                    onPress={() => {
                      switchStudioLayerMode('makeover');
                      setCategoryMenuOpen(false);
                    }}>
                    <Ionicons name="brush-outline" size={18} color={layerMode === 'makeover' ? '#2B160C' : '#FFD45C'} />
                  </Pressable>
                  <View pointerEvents="none" style={s.liveStudioModelBadge}>
                    <Text style={s.liveAvatarName} numberOfLines={1}>{activeDoll.name}</Text>
                    <Text style={s.liveAvatarOutfit} numberOfLines={1}>{visibleEquippedItems.length} pieces visible</Text>
                  </View>
                  <Pressable
                    style={({ pressed }) => [s.liveStudioFilterToggle, categoryMenuOpen && s.liveStudioFilterToggleActive, pressed && s.pressed]}
                    onPress={() => setCategoryMenuOpen(value => !value)}>
                    <Text style={[s.liveStudioFilterToggleTxt, categoryMenuOpen && s.liveStudioFilterToggleTxtActive]} numberOfLines={1}>{categoryMenuOpen ? 'Close' : 'Filter'}</Text>
                  </Pressable>
                  {!categoryMenuOpen ? (
                    <Pressable
                      style={({ pressed }) => [s.liveStudioCategoryToggle, s.liveStudioCategoryToggleCollapsed, pressed && s.pressed]}
                      onPress={() => setCategoryMenuOpen(true)}>
                      <Ionicons name={selectedCategory.icon} size={20} color="#FFF2BE" />
                      <Text style={s.liveStudioCategoryToggleTxt} numberOfLines={1}>{selectedCategory.label}</Text>
                    </Pressable>
                  ) : (
                    <View style={s.liveStudioBottomFilterDrawer}>
                      <View style={s.liveStudioLayerModeRow}>
                        {(['outerwear', 'underwear'] as StudioLayerMode[]).map(mode => {
                          const active = layerMode === mode;
                          return (
                            <Pressable
                              key={mode}
                              style={({ pressed }) => [s.liveStudioLayerModeBtn, active && s.liveStudioLayerModeBtnActive, pressed && s.pressed]}
                              onPress={() => switchStudioLayerMode(mode)}>
                              <Text style={[s.liveStudioLayerModeTxt, active && s.liveStudioLayerModeTxtActive]} numberOfLines={1}>
                                {mode === 'outerwear' ? 'Outer' : 'Under'}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      <ScrollView style={s.liveStudioBottomCategoryList} showsVerticalScrollIndicator={false}>
                      {activeCategories.map(category => {
                        const active = category.id === selectedCategoryId;
                        return (
                          <Pressable
                            key={category.id}
                            style={({ pressed }) => [s.liveStudioBottomCategoryBtn, active && s.liveStudioBottomCategoryBtnActive, pressed && s.pressed]}
                            onPress={() => {
                              setSelectedCategoryId(category.id);
                              const firstItem = activeItems.find(item => category.id === 'all' || item.categoryId === category.id);
                              if (firstItem) setSelectedItemId(firstItem.id);
                              setCategoryMenuOpen(false);
                            }}>
                            <Ionicons name={category.icon} size={17} color={active ? '#2B160C' : '#E5B47A'} />
                            <Text style={[s.liveStudioBottomCategoryTxt, active && s.liveStudioBottomCategoryTxtActive]} numberOfLines={1}>
                              {category.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                      </ScrollView>
                    </View>
                  )}
                </View>
                <ScrollView
                  horizontal
                  style={s.liveStudioRecipePreviewStack}
                  contentContainerStyle={s.liveStudioRecipePreviewContent}
                  showsHorizontalScrollIndicator={false}>
                  {previewItems.map(item => {
                    const owned = studioWardrobeItemOwned(item, economy);
                    const selected = selectedItem?.id === item.id;
                    const materialTheme = studioMaterialTheme(item);
                    return (
                      <Pressable
                        key={item.id}
                        style={({ pressed }) => [s.liveStudioRecipePreviewCard, { borderColor: materialTheme.border }, item.darkPreview && s.liveStudioRecipePreviewCardDark, owned && s.liveStudioRecipePreviewCardOwned, selected && s.liveStudioRecipePreviewCardSelected, pressed && s.pressed]}
                        onPress={() => {
                          setSelectedItemId(item.id);
                          if (studioWardrobeItemOwned(item, economy)) {
                            setEquippedSlots(prev => equipStudioItemBySlot(prev, item));
                          }
                        }}>
                        <View style={s.liveStudioRecipePreviewCardInner}>
                          <LinearGradient colors={materialTheme.colors} style={[s.liveGeneratedPickerImageFrame, item.darkPreview && s.liveGeneratedPickerImageFrameDark]}>
                            <Image source={STUDIO_PHOTO_TILE_ART[item.id] || STUDIO_REBUILT_PREVIEW_ART[item.id] || item.previewSource} style={s.liveGeneratedPickerImage} resizeMode="cover" />
                            <View style={s.liveGeneratedPickerBadge}>
                              <Text style={s.liveGeneratedPickerBadgeTxt}>{studioWardrobeTileNumber(item)}</Text>
                            </View>
                            <View style={s.liveGeneratedPickerActions}>
                              <View style={s.liveGeneratedPickerActionBtn}>
                                <Ionicons name="search-outline" size={15} color="#FFF7F8" />
                              </View>
                              <View style={s.liveGeneratedPickerActionBtn}>
                                <Ionicons name="star-outline" size={15} color="#FFF7F8" />
                              </View>
                            </View>
                            <View style={s.liveGeneratedPickerTitleBar}>
                              <Text style={s.liveGeneratedPickerTitleTxt} numberOfLines={1}>{studioWardrobeTileTitle(item)}</Text>
                            </View>
                          </LinearGradient>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
          </View>
        </View>
        {!cameraMode ? (
        <View style={s.liveStudioBottomNav}>
          <Pressable style={({ pressed }) => [s.liveStudioNavBtn, pressed && s.pressed]} onPress={onContracts}>
            <Ionicons name="home-outline" size={23} color="#E5B47A" />
            <Text style={s.liveStudioNavTxt}>Home</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [s.liveStudioNavBtn, pressed && s.pressed]} onPress={onPlayMatch}>
            <Ionicons name="sparkles-outline" size={23} color="#E5B47A" />
            <Text style={s.liveStudioNavTxt}>Match-3</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [s.liveStudioNavBtn, s.liveStudioNavBtnActive, pressed && s.pressed]} onPress={onOpenStudio}>
            <Ionicons name="construct" size={23} color="#FFD45C" />
            <Text style={[s.liveStudioNavTxt, s.liveStudioNavTxtActive]}>Studio</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [s.liveStudioNavBtn, pressed && s.pressed]} onPress={onOpenStudio}>
            <Ionicons name="bag-handle-outline" size={23} color="#E5B47A" />
            <Text style={s.liveStudioNavTxt}>Boutique</Text>
          </Pressable>
        </View>
        ) : null}
      </LinearGradient>
    </ImageBackground>
  );
}

function materialCostText(cost: MaterialWallet) {
  return (Object.entries(cost) as [MaterialId, number][])
    .filter(([, amount]) => amount > 0)
    .map(([id, amount]) => `${amount} ${MATERIALS[id].short}`)
    .join('  ');
}

function StudioScreen({ economy, onBack, onPlayMatch, onCraft, onCampaign }: {
  economy: EconomyState;
  onBack: () => void;
  onPlayMatch: () => void;
  onCraft: (recipe: StudioRecipe) => void;
  onCampaign: (recipe: StudioRecipe) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'ready' | 'owned'>('ready');
  const [query, setQuery] = useState('');
  const recipes = STUDIO_RECIPES.filter(recipe =>
    recipe.name.toLowerCase().includes(query.toLowerCase()) &&
    (filter === 'all' || (filter === 'owned' ? economy.craftedItemIds.includes(recipe.id) : canCraftRecipe(economy, recipe))));
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.panel }} contentContainerStyle={s.classicStudio}>
      <View style={s.classicBrandRow}>
        <View><Text style={s.classicEyebrow}>MAKE IT. STYLE IT. SHOW IT.</Text><Text style={s.classicTitle}>Cotton Club Studio</Text></View>
        <Text style={s.classicWallet}>{economy.coins} coins · {economy.hype} hype</Text>
      </View>
      <View style={s.classicNav}>
        <Pressable accessibilityRole="button" onPress={onBack} style={[s.classicNavButton, s.classicNavActive]}><Text style={s.classicButtonText}>Back to Closet</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={onPlayMatch} style={s.classicNavButton}><Text style={s.classicButtonText}>Play Match-3</Text></Pressable>
      </View>
      <Text style={s.classicSmall}>Win materials in Match-3, craft new pieces, then run campaigns to earn coins and hype.</Text>
      <View style={s.classicCategories}>{Object.values(MATERIALS).map(material => <View key={material.id} style={s.classicMaterial}><Text style={s.classicButtonText}>{material.name}</Text><Text style={s.classicTitle}>{economy.materials[material.id] || 0}</Text></View>)}</View>
      <TextInput accessibilityLabel="Search recipes" placeholder="Find a garment…" value={query} onChangeText={setQuery} style={s.classicSearch} placeholderTextColor={C.pale} />
      <View style={s.classicNav}>{(['ready', 'owned', 'all'] as const).map(value => <Pressable accessibilityRole="button" key={value} onPress={() => setFilter(value)} style={[s.classicNavButton, filter === value && s.classicNavActive]}><Text style={s.classicButtonText}>{value === 'ready' ? 'Ready to craft' : value === 'owned' ? 'Owned & campaigns' : 'All recipes'}</Text></Pressable>)}</View>
      {!recipes.length && <Text style={s.classicSmall}>No recipes here yet. Play Match-3 for more materials, or browse all recipes.</Text>}
      <View style={s.classicCategories}>{recipes.map(recipe => {
        const owned = economy.craftedItemIds.includes(recipe.id);
        const ready = canCraftRecipe(economy, recipe);
        const art = itemArt(recipeToGlowItem(recipe));
        return <View key={recipe.id} style={s.classicRecipe}>
          {art ? <Image source={art} style={{ width: '100%', height: 160 }} resizeMode="contain" /> : <View style={s.classicRecipeFallback}><Ionicons name={slotIconName(recipe.slot as EquipSlot)} size={38} color={C.wine} /><Text style={s.classicSmall}>{recipe.vibe}</Text></View>}
          <Text style={s.classicEyebrow}>{recipe.rarity} · {owned ? 'IN YOUR CLOSET' : 'RECIPE'}</Text>
          <Text style={s.classicRecipeTitle}>{recipe.name}</Text>
          <Text style={s.classicSmall}>{recipe.coinCost} coins · {Object.entries(recipe.cost).map(([id, count]) => `${count} ${id}`).join(' · ')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`${owned ? 'Run campaign for' : 'Craft'} ${recipe.name}`} disabled={!owned && !ready} onPress={() => owned ? onCampaign(recipe) : onCraft(recipe)} style={[s.classicNavButton, s.classicNavActive, !owned && !ready && { opacity: 0.45 }]}><Text style={s.classicButtonText}>{owned ? 'Run Campaign' : ready ? 'Craft & add to closet' : 'More materials needed'}</Text></Pressable>
        </View>;
      })}</View>
      <Text style={s.classicTitle}>Campaign results</Text>
      {!economy.campaignLog.length && <Text style={s.classicSmall}>Your first campaign starts with a piece you own.</Text>}
      {economy.campaignLog.map(log => <View key={log.id} style={s.classicResult}><Text style={s.classicRecipeTitle}>{log.itemName}</Text><Text style={s.classicSmall}>{log.likes} likes · +{log.sales} coins · +{log.hype} hype</Text></View>)}
    </ScrollView>
  );
}

function pickWeightedRecipe(levelId: number, ownedIds: string[]) {
  const ids = WESTERN_LEVEL_RECIPE_IDS[levelId] || [];
  const pool = ids
    .map(id => STUDIO_RECIPES.find(recipe => recipe.id === id))
    .filter((recipe): recipe is StudioRecipe => !!recipe && !ownedIds.includes(recipe.id));
  if (!pool.length) return null;
  const total = pool.reduce((sum, recipe) => sum + (recipe.pullWeight || 10), 0);
  const roll = Math.random() * total;
  let cursor = 0;
  for (const recipe of pool) {
    cursor += recipe.pullWeight || 10;
    if (roll <= cursor) {
      return { recipe, odds: Math.round(((recipe.pullWeight || 10) / total) * 100) };
    }
  }
  const recipe = pool[pool.length - 1];
  return { recipe, odds: Math.round(((recipe.pullWeight || 10) / total) * 100) };
}

function WheelUnlockModal({
  prize,
  onClose,
}: {
  prize: WheelPrize | null;
  onClose: () => void;
}) {
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!prize) return;
    spin.setValue(0);
    Animated.timing(spin, {
      toValue: 1,
      duration: 1600,
      useNativeDriver: true,
    }).start();
  }, [prize, spin]);

  if (!prize) return null;
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '1395deg'] });
  const scale = spin.interpolate({ inputRange: [0, 0.72, 1], outputRange: [0.88, 1.08, 1] });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.wheelOverlay}>
        <View style={s.wheelBackdrop} />
        <View style={s.wheelCard}>
          <Text style={s.wheelEyebrow}>First Clear Pull</Text>
          <View style={s.wheelFrame}>
            <View style={s.wheelPointer} />
            <Animated.View style={[s.wheelDisc, { transform: [{ rotate }, { scale }] }]}>
              {['#FFD45C', '#4F78A5', '#D95545', '#FFF9F0', '#7B4A22', '#B9415F'].map((color, index) => (
                <View key={color} style={[s.wheelSlice, { backgroundColor: color, transform: [{ rotate: `${index * 60}deg` }] }]} />
              ))}
              <View style={s.wheelCenter}><Text style={s.wheelCenterTxt}>CC</Text></View>
            </Animated.View>
          </View>
          <Text style={s.wheelTitle}>{prize.recipe.name}</Text>
          <Text style={s.wheelSub}>{prize.recipe.rarity.toUpperCase()} pull | about {prize.odds}% on this wheel</Text>
          <Text style={s.wheelFlavor}>{prize.recipe.vibe}. It is now in your closet, and the Studio recipe remains in the catalog.</Text>
          <Pressable style={({ pressed }) => [s.wheelClaimBtn, pressed && s.pressed]} onPress={onClose}>
            <Text style={s.wheelClaimTxt}>Claim Piece</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function clampValue(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

type SocialSceneCard = {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  icon: keyof typeof Ionicons.glyphMap;
  palette: string[];
  imageUrl: string;
  draft: SceneDraft;
};

const SOCIAL_SCENE_SECTIONS: { id: string; title: string; cards: SocialSceneCard[] }[] = [
  {
    id: 'spotlight',
    title: 'Social Spotlights',
    cards: [
      {
        id: 'roof-friends',
        title: 'Friends On The Roof',
        subtitle: 'golden hour skyline, casual candid energy',
        tag: 'Friends',
        icon: 'people-outline',
        palette: ['#FFDDEB', '#FF7FB0', '#7B2352'],
        imageUrl: 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=700&q=80',
        draft: { location: 'city rooftop with friends at sunset', props: 'phone, sparkling drinks, rooftop rail, skyline', lighting: 'warm golden-hour rim light', mood: 'playful influencer candid', camera: 'portrait social post, full head visible, fashion details clear' },
      },
      {
        id: 'mirror-selfie',
        title: 'Mirror Fit Check',
        subtitle: 'bedroom mirror, outfit-first post',
        tag: 'Selfie',
        icon: 'phone-portrait-outline',
        palette: ['#FFF4D8', '#F2C84B', '#8D3162'],
        imageUrl: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=700&q=80',
        draft: { location: 'clean bedroom mirror selfie setup', props: 'phone, standing mirror, soft bedding, small styling table', lighting: 'soft window light with warm phone glow', mood: 'confident fit check', camera: 'mirror selfie, face centered, full outfit visible' },
      },
      {
        id: 'concert-line',
        title: 'Concert Line',
        subtitle: 'night-out crowd glow, flash photo feel',
        tag: 'Event',
        icon: 'musical-notes-outline',
        palette: ['#2C0C3B', '#C957FF', '#F3D08A'],
        imageUrl: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=700&q=80',
        draft: { location: 'concert venue line at night', props: 'ticket wristband, neon sign, friends nearby', lighting: 'flash photo with purple venue glow', mood: 'excited night-out fashion', camera: 'vertical Instagram flash photo, crisp outfit detail' },
      },
      {
        id: 'coffee-run',
        title: 'Coffee Run',
        subtitle: 'street style, errands but cute',
        tag: 'Street',
        icon: 'cafe-outline',
        palette: ['#E7F4FF', '#A7D8FF', '#8D3162'],
        imageUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=700&q=80',
        draft: { location: 'sunny coffee shop sidewalk', props: 'iced coffee, tote bag, cafe window', lighting: 'bright morning street light', mood: 'effortless casual street style', camera: 'vertical lifestyle photo, candid walking pose' },
      },
    ],
  },
  {
    id: 'places',
    title: 'Places To Post From',
    cards: [
      {
        id: 'beach-chair',
        title: 'Beach Chair',
        subtitle: 'lounging, sunwashed, glossy summer post',
        tag: 'Outdoors',
        icon: 'sunny-outline',
        palette: ['#BFEFFF', '#FFB4C8', '#1F8A9A'],
        imageUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=700&q=80',
        draft: { location: 'beach chair on bright shoreline', props: 'striped towel, sunglasses, beach bag, sparkling water', lighting: 'sunny beach light with soft bounce', mood: 'relaxed summer editorial', camera: 'vertical fashion lifestyle photo, full head visible' },
      },
      {
        id: 'carnival-date',
        title: 'Carnival Lights',
        subtitle: 'rides, prizes, neon color, date-night energy',
        tag: 'Random event',
        icon: 'sparkles-outline',
        palette: ['#2B0B28', '#FF4FA3', '#F2C84B'],
        imageUrl: 'https://images.unsplash.com/photo-1533928298208-27ff66555d8d?auto=format&fit=crop&w=700&q=80',
        draft: { location: 'night carnival midway', props: 'game booth, plush prize, ferris wheel lights', lighting: 'colorful neon carnival glow', mood: 'flirty playful event photo', camera: 'vertical social post, cinematic bokeh' },
      },
      {
        id: 'road-trip-car',
        title: 'Passenger Seat',
        subtitle: 'drive-by sunlight, candid travel story',
        tag: 'Travel',
        icon: 'car-sport-outline',
        palette: ['#FFF1CF', '#E96C92', '#3E5C76'],
        imageUrl: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=700&q=80',
        draft: { location: 'parked car during a scenic road trip', props: 'open car door, sunglasses, travel bag', lighting: 'late afternoon sunlight through windshield', mood: 'spontaneous travel candid', camera: 'portrait photo from outside car door, outfit readable' },
      },
      {
        id: 'campfire',
        title: 'Campfire Story',
        subtitle: 'cozy outdoors, blanket, warm sparks',
        tag: 'Outdoors',
        icon: 'bonfire-outline',
        palette: ['#1A2030', '#FF9F5A', '#FFE1A8'],
        imageUrl: 'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=700&q=80',
        draft: { location: 'cozy campsite by a small campfire', props: 'blanket, lantern, camping chair, trees', lighting: 'warm firelight plus blue dusk sky', mood: 'cozy candid outdoors', camera: 'vertical lifestyle portrait, face and outfit visible' },
      },
    ],
  },
  {
    id: 'randoms',
    title: 'Random Generators',
    cards: [
      {
        id: 'random-romantic',
        title: 'Random Romantic',
        subtitle: 'soft date-night lighting and intimate mood',
        tag: 'Random',
        icon: 'heart-outline',
        palette: ['#FFE5F0', '#B64AD8', '#8D3162'],
        imageUrl: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=700&q=80',
        draft: { location: 'random romantic social-media location', props: 'flowers, soft seating, small table detail', lighting: 'dreamy warm low light', mood: 'romantic polished fashion moment', camera: 'vertical editorial post, centered face and outfit' },
      },
      {
        id: 'random-outdoors',
        title: 'Random Outdoors',
        subtitle: 'park, beach, rooftop, street, or festival',
        tag: 'Random',
        icon: 'leaf-outline',
        palette: ['#E6FFF0', '#79D89A', '#7B2352'],
        imageUrl: 'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=700&q=80',
        draft: { location: 'random beautiful outdoor influencer setting', props: 'seasonal scenery and one lifestyle prop', lighting: 'natural flattering daylight', mood: 'fresh outdoor social post', camera: 'vertical candid fashion photo' },
      },
      {
        id: 'random-event',
        title: 'Random Event',
        subtitle: 'movies, arcade, gallery, party, carnival',
        tag: 'Random',
        icon: 'ticket-outline',
        palette: ['#17172B', '#55C7FF', '#FF7FB0'],
        imageUrl: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=700&q=80',
        draft: { location: 'random fun event location', props: 'recognizable event props, tickets, lights, crowd hints', lighting: 'cinematic event lighting', mood: 'alive, candid, shareable', camera: 'vertical social post with strong fashion read' },
      },
    ],
  },
];

function MuseSwitcherModal({
  visible,
  dolls,
  activeDoll,
  gallery,
  onSelect,
  onClose,
}: {
  visible: boolean;
  dolls: DollProfile[];
  activeDoll: DollProfile;
  gallery: GeneratedPhoto[];
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(430, Math.max(300, width - 28));
  const panelContentWidth = panelWidth - 24;
  const cardWidth = Math.floor((panelContentWidth - 28) / 2);
  const imageWidth = Math.max(134, cardWidth - 8);
  const imageHeight = Math.round(imageWidth * 1.48);
  const [selectedId, setSelectedId] = useState(activeDoll.id);
  const [previewSides, setPreviewSides] = useState<Record<string, DiptychSide>>({});
  useEffect(() => {
    if (visible) setSelectedId(activeDoll.id);
  }, [visible, activeDoll.id]);
  const selected = dolls.find(doll => doll.id === selectedId) ?? activeDoll;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.switcherOverlay}>
        <Pressable style={s.switcherBackdrop} onPress={onClose} />
        <View style={s.switcherPanel}>
          <View style={s.switcherHeader}>
            <View>
              <Text style={s.catalogEyebrow}>Muse Selector</Text>
              <Text style={s.switcherTitle}>Choose who is up</Text>
            </View>
            <Pressable style={s.photoRevealClose} onPress={onClose}>
              <Ionicons name="close" size={20} color="#8D3162" />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={s.switcherGrid} showsVerticalScrollIndicator={false}>
            {dolls.map(doll => {
              const thumb = dollThumbnailUri(doll, gallery);
              const comboLayout = thumb ? comboLayoutForGallery(gallery, thumb) : 'auto';
              const side = previewSides[doll.id] ?? 'dressed';
              const isSelected = doll.id === selectedId;
              return (
                <Pressable
                  key={doll.id}
                  style={({ pressed }) => [s.switcherMuseCard, { width: cardWidth }, isSelected && s.switcherMuseCardOn, pressed && s.pressed]}
                  onPress={() => {
                    if (isSelected) {
                      setPreviewSides(prev => ({ ...prev, [doll.id]: nextComboSide(prev[doll.id] ?? 'dressed') }));
                    } else {
                      setSelectedId(doll.id);
                      setPreviewSides(prev => ({ ...prev, [doll.id]: 'underwear' }));
                    }
                  }}>
                  <View style={[s.switcherMuseImage, { width: imageWidth, height: imageHeight }]}>
                    {thumb ? (
                      <DiptychImage
                        uri={thumb}
                        side={side}
                        comboLayout={comboLayout}
                        style={{ width: imageWidth, height: imageHeight, borderRadius: 8 }}
                        resizeMode="cover"
                        imageStyle={GENERATED_PHOTO_COVER_TOP_STYLE}
                      />
                    ) : (
                      <View style={s.switcherInitialWrap}>
                        <Text style={s.switcherInitial}>{doll.name.slice(0, 1).toUpperCase()}</Text>
                      </View>
                    )}
                    <View style={s.switcherMuseNamePill}>
                      <Text style={s.switcherMuseName} numberOfLines={1}>{doll.name}</Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
          <Pressable
            style={({ pressed }) => [s.switcherUseBtn, pressed && s.pressed]}
            onPress={() => {
              onSelect(selected.id);
              onClose();
            }}>
            <LinearGradient colors={['#F6E2FF', '#A14DDB', '#53206F']} style={s.switcherUseGlass}>
              <Ionicons name="diamond-outline" size={17} color="#FFF9FC" />
              <Text style={s.switcherUseTxt}>Use {selected.name}</Text>
            </LinearGradient>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function CompanionPickerModal({
  visible,
  dolls,
  activeDoll,
  selectedDoll,
  gallery,
  onSelect,
  onClose,
}: {
  visible: boolean;
  dolls: DollProfile[];
  activeDoll: DollProfile;
  selectedDoll: DollProfile | null;
  gallery: GeneratedPhoto[];
  onSelect: (id: string | null) => void;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const options = dolls.filter(doll => doll.id !== activeDoll.id);
  const panelWidth = Math.min(430, Math.max(300, width - 28));
  const panelContentWidth = panelWidth - 24;
  const cardWidth = Math.floor((panelContentWidth - 28) / 2);
  const imageWidth = Math.max(134, cardWidth - 8);
  const imageHeight = Math.round(imageWidth * 1.36);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.switcherOverlay}>
        <Pressable style={s.switcherBackdrop} onPress={onClose} />
        <View style={s.switcherPanel}>
          <View style={s.switcherHeader}>
            <View>
              <Text style={s.catalogEyebrow}>Friend Shoot</Text>
              <Text style={s.switcherTitle}>Add a friend</Text>
            </View>
            <Pressable style={s.photoRevealClose} onPress={onClose}>
              <Ionicons name="close" size={20} color="#8D3162" />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={s.switcherGrid} showsVerticalScrollIndicator={false}>
            {options.map(doll => {
              const thumb = dollThumbnailUri(doll, gallery);
              const comboLayout = thumb ? comboLayoutForGallery(gallery, thumb) : 'auto';
              const selected = doll.id === selectedDoll?.id;
              return (
                <Pressable
                  key={doll.id}
                  style={({ pressed }) => [s.switcherMuseCard, { width: cardWidth }, selected && s.switcherMuseCardOn, pressed && s.pressed]}
                  onPress={() => {
                    onSelect(doll.id);
                    onClose();
                  }}>
                  <View style={[s.switcherMuseImage, { width: imageWidth, height: imageHeight }]}>
                    {thumb ? (
                      <DiptychImage
                        uri={thumb}
                        side="dressed"
                        comboLayout={comboLayout}
                        style={{ width: imageWidth, height: imageHeight, borderRadius: 8 }}
                        resizeMode="cover"
                        imageStyle={GENERATED_PHOTO_COVER_TOP_STYLE}
                      />
                    ) : (
                      <View style={s.switcherInitialWrap}>
                        <Text style={s.switcherInitial}>{doll.name.slice(0, 1).toUpperCase()}</Text>
                      </View>
                    )}
                    <View style={s.switcherMuseNamePill}>
                      <Text style={s.switcherMuseName} numberOfLines={1}>{doll.name}</Text>
                    </View>
                    {selected ? (
                      <Pressable
                        style={({ pressed }) => [s.companionRemoveBubble, pressed && s.pressed]}
                        onPress={event => {
                          event.stopPropagation();
                          onSelect(null);
                        }}>
                        <Ionicons name="close" size={16} color="#FFF9FC" />
                      </Pressable>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
          {selectedDoll ? (
            <Pressable
              style={({ pressed }) => [s.switcherUseBtn, pressed && s.pressed]}
              onPress={() => onSelect(null)}>
              <LinearGradient colors={['#FFF0F7', '#D95597', '#8D3162']} style={s.switcherUseGlass}>
                <Ionicons name="person-remove-outline" size={17} color="#FFF9FC" />
                <Text style={s.switcherUseTxt}>Remove {selectedDoll.name}</Text>
              </LinearGradient>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function SceneLibraryModal({
  visible,
  draft,
  onPick,
  onClose,
}: {
  visible: boolean;
  draft: SceneDraft;
  onPick: (draft: SceneDraft) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.sceneLibraryOverlay}>
        <Pressable style={s.sceneLibraryBackdrop} onPress={onClose} />
        <View style={s.sceneLibraryPanel}>
          <View style={s.switcherHeader}>
            <View>
              <Text style={s.catalogEyebrow}>Scene Home</Text>
              <Text style={s.switcherTitle}>Pick the next post</Text>
            </View>
            <Pressable style={s.photoRevealClose} onPress={onClose}>
              <Ionicons name="close" size={20} color="#8D3162" />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.sceneLibraryBody}>
            {SOCIAL_SCENE_SECTIONS.map(section => (
              <View key={section.id} style={s.sceneLibrarySection}>
                <Text style={s.sceneLibrarySectionTitle}>{section.title}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sceneLibraryRail}>
                  {section.cards.map(card => {
                    const selected = draft.location === card.draft.location && draft.mood === card.draft.mood;
                    return (
                      <Pressable
                        key={card.id}
                        style={({ pressed }) => [s.sceneLibraryCard, selected && s.sceneLibraryCardOn, pressed && s.pressed]}
                        onPress={() => {
                          onPick(card.draft);
                          onClose();
                        }}>
                        <ImageBackground
                          source={{ uri: card.imageUrl }}
                          style={[s.sceneLibraryThumb, { backgroundColor: card.palette[0] }]}
                          imageStyle={s.sceneLibraryThumbImage}>
                          <LinearGradient
                            colors={['rgba(43,18,33,0.02)', 'rgba(43,18,33,0.56)']}
                            style={s.sceneLibraryPhotoShade}>
                            <View style={[s.sceneLibraryIconBubble, { borderColor: card.palette[1] }]}>
                              <Ionicons name={card.icon} size={20} color="#FFF9FC" />
                            </View>
                          </LinearGradient>
                        </ImageBackground>
                        <View style={s.sceneLibraryCopy}>
                          <Text style={s.sceneLibraryTag}>{card.tag}</Text>
                          <Text style={s.sceneLibraryName} numberOfLines={1}>{card.title}</Text>
                          <Text style={s.sceneLibrarySub} numberOfLines={2}>{card.subtitle}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function profileSourceRect(photo: GeneratedPhoto, side: DiptychSide, imgWidth: number, imgHeight: number) {
  let sx = 0;
  let sy = 0;
  let sw = imgWidth;
  let sh = imgHeight;
  const aspect = imgWidth / imgHeight;
  if (photo.layer === 'combo' && aspect >= 1.16) {
    if (photo.comboLayout === 'grid4' || photo.comboLayout === 'grid5') {
      const order = photo.comboLayout === 'grid5' ? GRID5_VIEW_ORDER : GRID4_VIEW_ORDER;
      const normalized = photo.comboLayout === 'grid4' && side === 'kiss' ? 'playful' : normalizeComboSide(side);
      const index = Math.max(0, order.indexOf(normalized));
      const cols = photo.comboLayout === 'grid5' ? 3 : 2;
      const rows = 2;
      sw = imgWidth / cols;
      sh = imgHeight / rows;
      sx = (index % cols) * sw;
      sy = Math.floor(index / cols) * sh;
    } else {
      sw = imgWidth / 2;
      sx = normalizeComboSide(side) === 'underwear' ? sw : 0;
    }
  }
  return { sx, sy, sw, sh };
}

function getImageDimensions(uri: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      reject,
    );
  });
}

async function buildProfileCropUri(photo: GeneratedPhoto, side: DiptychSide, zoom: number, offsetX: number, offsetY: number) {
  try {
    const { width, height } = await getImageDimensions(photo.uri);
    const { sx, sy, sw, sh } = profileSourceRect(photo, side, width, height);
    const targetW = 768;
    const targetH = 1024;
    const coverScale = Math.max(targetW / sw, targetH / sh) * zoom;
    const cropW = clampValue(targetW / coverScale, 24, sw);
    const cropH = clampValue(targetH / coverScale, 24, sh);
    const faceWeightedCenterY = sh > sw * 1.05 ? sh * 0.28 : sh * 0.5;
    const cropX = clampValue(sw / 2 - cropW / 2 - offsetX / coverScale, 0, sw - cropW);
    const cropY = clampValue(faceWeightedCenterY - cropH / 2 - offsetY / coverScale, 0, sh - cropH);
    const result = await ImageManipulator.manipulateAsync(
      photo.uri,
      [{
        crop: {
          originX: Math.round(sx + cropX),
          originY: Math.round(sy + cropY),
          width: Math.max(1, Math.round(cropW)),
          height: Math.max(1, Math.round(cropH)),
        },
      }],
      {
        compress: 1,
        format: ImageManipulator.SaveFormat.PNG,
      },
    );
    return result.uri || photo.uri;
  } catch {
    return photo.uri;
  }
}

function ProfileCropModal({
  photo,
  dollName,
  onClose,
  onSave,
}: {
  photo: GeneratedPhoto | null;
  dollName: string;
  onClose: () => void;
  onSave: (photo: GeneratedPhoto, uri: string) => void;
}) {
  const { width } = useWindowDimensions();
  const frameWidth = Math.min(320, Math.max(250, width - 48));
  const frameHeight = Math.round(frameWidth * 4 / 3);
  const [side, setSide] = useState<DiptychSide>('dressed');
  const [zoom, setZoom] = useState(1.18);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const offsetRef = useRef(offset);
  const startRef = useRef(offset);
  const frameWidthRef = useRef(300);
  useEffect(() => {
    if (photo) {
      setSide('dressed');
      setZoom(1.18);
      setOffset({ x: 0, y: 0 });
    }
  }, [photo?.id, frameWidth]);
  useEffect(() => {
    offsetRef.current = offset;
  }, [offset]);
  frameWidthRef.current = frameWidth;
  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {
      startRef.current = offsetRef.current;
    },
    onPanResponderMove: (_event, gesture) => {
      const limit = frameWidthRef.current * 0.72;
      setOffset({
        x: clampValue(startRef.current.x + gesture.dx, -limit, limit),
        y: clampValue(startRef.current.y + gesture.dy, -limit, limit),
      });
    },
  })).current;
  if (!photo) return null;
  const isCombo = photo.layer === 'combo';
  const save = async () => {
    if (saving) return;
    setSaving(true);
    const uri = await buildProfileCropUri(photo, side, zoom, offset.x, offset.y);
    onSave(photo, uri);
    setSaving(false);
    onClose();
  };
  return (
    <Modal visible={!!photo} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.profileCropOverlay}>
        <PolkaDots />
        <View style={s.profileCropPanel}>
          <View style={s.switcherHeader}>
            <View>
              <Text style={s.catalogEyebrow}>Profile Crop</Text>
              <Text style={s.switcherTitle}>Frame {dollName}</Text>
            </View>
            <Pressable style={s.photoRevealClose} onPress={onClose}>
              <Ionicons name="close" size={20} color="#8D3162" />
            </Pressable>
          </View>
          <View style={[s.profileCropStage, { width: frameWidth, height: frameHeight }]} {...panResponder.panHandlers}>
            {isCombo ? (
              <View style={{ transform: [{ translateX: offset.x }, { translateY: offset.y }, { scale: zoom }] }}>
                <DiptychImage
                  uri={photo.uri}
                  side={side}
                  comboLayout={photo.comboLayout ?? 'auto'}
                  style={{ width: frameWidth, height: frameHeight, borderRadius: 0 }}
                  resizeMode="cover"
                  imageStyle={GENERATED_PHOTO_COVER_TOP_STYLE}
                />
              </View>
            ) : (
              <Image
                source={{ uri: photo.uri }}
                style={[
                  s.profileCropImage,
                  {
                    width: frameWidth,
                    height: frameHeight,
                    transform: [{ translateX: offset.x }, { translateY: offset.y }, { scale: zoom }],
                  },
                ]}
              />
            )}
            <View style={s.profileCropSquare} pointerEvents="none" />
          </View>
          {isCombo ? (
            <View style={s.diptychToggleRow}>
              {COMBO_VIEW_ORDER.map(view => (
                <Pressable key={view} style={[s.diptychTab, side === view && s.diptychTabOn]} onPress={() => setSide(view)}>
                  <Text style={[s.diptychTabTxt, side === view && s.diptychTabTxtOn]}>{comboSideLabel(view)}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <View style={s.cropControlGrid}>
            <Pressable style={s.cropBtn} onPress={() => setOffset(o => ({ ...o, y: o.y - 10 }))}><Text style={s.cropBtnTxt}>Up</Text></Pressable>
            <Pressable style={s.cropBtn} onPress={() => setOffset(o => ({ ...o, x: o.x - 10 }))}><Text style={s.cropBtnTxt}>Left</Text></Pressable>
            <Pressable style={s.cropBtn} onPress={() => setZoom(z => Math.min(2.2, Number((z + 0.08).toFixed(2))))}><Text style={s.cropBtnTxt}>Zoom +</Text></Pressable>
            <Pressable style={s.cropBtn} onPress={() => setZoom(z => Math.max(0.85, Number((z - 0.08).toFixed(2))))}><Text style={s.cropBtnTxt}>Zoom -</Text></Pressable>
            <Pressable style={s.cropBtn} onPress={() => setOffset(o => ({ ...o, x: o.x + 10 }))}><Text style={s.cropBtnTxt}>Right</Text></Pressable>
            <Pressable style={s.cropBtn} onPress={() => setOffset(o => ({ ...o, y: o.y + 10 }))}><Text style={s.cropBtnTxt}>Down</Text></Pressable>
          </View>
          <Text style={s.profileCropHint}>Drag the photo, nudge it, then save the exact portrait profile frame.</Text>
          <View style={s.photoRevealActions}>
            <Pressable style={s.photoRevealSecondary} onPress={onClose}><Text style={s.photoRevealSecondaryTxt}>Cancel</Text></Pressable>
            <Pressable style={s.photoRevealPrimary} onPress={save}><Text style={s.photoRevealPrimaryTxt}>{saving ? 'Saving...' : 'Use Crop'}</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Menu Sheet ───────────────────────────────────────────────────────────────

function MenuSheet({ visible, onClose, allItems, customCollections, onAddCollection, unlockedIds, equipped, savedFits, dolls, activeDoll, onSaveDoll, onSelectDoll, onRemoveDoll, onCycleDollLocation, onEquip, onClearSlot, onClearAll, onSaveFit, onApplySavedFit, onRandomizeFit, onUsePastShoot, onFillMusePhotos, onRegenerateMusePhoto, musePhotoLoadingIds, musePhotoFillLoading, onSetDollProfilePhoto, duplicates, level, streak, bars, gen, onRegenerate, generationQuality, onGenerationQualityChange, onShowRetailPilotGift, onPlayMatch, onOpenStudio, economy }: {
  visible: boolean;
  onClose: () => void;
  allItems: GlowItem[];
  customCollections: CustomCollection[];
  onAddCollection: (draft: CollectionDraft) => void;
  unlockedIds: string[];
  equipped: Equipped;
  savedFits: SavedFit[];
  dolls: DollProfile[];
  activeDoll: DollProfile;
  onSaveDoll: (doll: DollProfile) => void;
  onSelectDoll: (id: string) => void;
  onRemoveDoll: (id: string) => void;
  onCycleDollLocation: () => void;
  onEquip: (item: GlowItem) => void;
  onClearSlot: (slot: EquipSlot) => void;
  onClearAll: () => void;
  onSaveFit: (name: string) => void;
  onApplySavedFit: (fit: SavedFit) => void;
  onRandomizeFit: (items: GlowItem[], context: AppContext) => void;
  onUsePastShoot: (photo: GeneratedPhoto) => void;
  onFillMusePhotos: () => void;
  onRegenerateMusePhoto: (id: string) => void;
  musePhotoLoadingIds: string[];
  musePhotoFillLoading: boolean;
  onSetDollProfilePhoto: (photo: GeneratedPhoto) => void;
  duplicates: Record<string, number>;
  level: number;
  streak: number;
  bars: Bars;
  gen: GenController;
  onRegenerate: (promptPatch?: string, layer?: 'full' | 'underwear' | 'outerwear' | 'combo', companionDoll?: DollProfile) => void;
  generationQuality: GenerationQuality;
  onGenerationQualityChange: (quality: GenerationQuality) => void;
  onShowRetailPilotGift: () => void;
  onPlayMatch: () => void;
  onOpenStudio: () => void;
  economy: EconomyState;
}) {
  const insets = useSafeAreaInsets();
  const { width: nativeWidth } = useWindowDimensions();
  const [tab, setTab] = useState<MenuTab>('closet');
  const [cTab, setCTab] = useState<ClosetTab>(() =>
    ['#closet-underwear', '#closet-bras'].includes((globalThis as any)?.location?.hash) ? 'underwear' : 'outfit'
  );
  const [selectedSlot, setSelectedSlot] = useState<EquipSlot>(() =>
    (globalThis as any)?.location?.hash === '#closet-bras'
      ? 'bra'
      : (globalThis as any)?.location?.hash === '#closet-underwear'
        ? 'panty'
        : 'outfit'
  );
  const [navOpen, setNavOpen] = useState(false);
  const [museSwitcherOpen, setMuseSwitcherOpen] = useState(false);
  const [sceneLibraryOpen, setSceneLibraryOpen] = useState(false);
  const [hoverSlot, setHoverSlot] = useState<EquipSlot | null>(null);
  const [dollEditorOpen, setDollEditorOpen] = useState(false);
  const [dollEditorDraft, setDollEditorDraft] = useState<DollProfile | null>(null);
  const [sceneBuilderOpen, setSceneBuilderOpen] = useState(false);
  const [workbenchTab, setWorkbenchTab] = useState<WorkbenchTab>('outfit');
  const [activeContext, setActiveContext] = useState<AppContext>(() =>
    ['#closet-underwear', '#closet-bras'].includes((globalThis as any)?.location?.hash) ? 'velvet' : 'cotton'
  );
  const [shootMode, setShootMode] = useState<ShootMode>('dressing');
  const [poseIndex, setPoseIndex] = useState(0);
  const [sceneDraft, setSceneDraft] = useState<SceneDraft>(DEFAULT_SCENE_DRAFT);
  const [shootCompanionId, setShootCompanionId] = useState<string | null>(null);
  const [bodyScrollLocked, setBodyScrollLocked] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [seenItemIds, setSeenItemIds] = useState<string[] | null>(null);
  const isVelvet = activeContext === 'velvet';
  useEffect(() => {
    if (!visible) setBodyScrollLocked(false);
  }, [visible]);

  const unlockedItems = allItems.filter(i => unlockedIds.includes(i.id));
  const contextUnlockedItems = unlockedItems.filter(item => itemVisibleInContext(item, activeContext));
  const contextAllItems = allItems.filter(item => itemVisibleInContext(item, activeContext));
  void customCollections;
  void onAddCollection;
  void savedFits;
  void onSaveFit;
  void onApplySavedFit;
  void contextAllItems;
  const cImg = closetImage(equipped, level, streak);
  const viewportWidth = Math.min(nativeWidth, (globalThis as any).innerWidth || nativeWidth);
  const sheetWidth = viewportWidth;
  const compactHeader = viewportWidth < 1000;
  const slots = CLOSET_TABS.find(t => t.id === cTab)?.slots ?? [];
  // Always allow Photo Shoot — items without a poseHint fall back to the
  // generic full-body pose inside buildPrompts. Gating on poseHint here meant
  // every Cotton Club catalog item silently disabled generation.
  const photoshootReady = Object.values(equipped).some(item => !!item);
  const latestDollPhoto = gen.gallery.find(photo => photo.dollId === activeDoll.id && isStablePhotoUri(photo.uri));
  const currentUriPhoto = gen.uri ? gen.gallery.find(photo => photo.uri === gen.uri && isStablePhotoUri(photo.uri)) : null;
  const activeCurrentPhoto = currentUriPhoto && (!currentUriPhoto.dollId || currentUriPhoto.dollId === activeDoll.id) ? currentUriPhoto : null;
  const activeHeroPhoto =
    activeCurrentPhoto ||
    latestDollPhoto;
  const activeDollFallbackUri = isStablePhotoUri(activeDoll.thumbnailUri) ? activeDoll.thumbnailUri : null;
  const heroSource: ImageSourcePropType = activeHeroPhoto ? { uri: activeHeroPhoto.uri } : activeDollFallbackUri ? { uri: activeDollFallbackUri } : LUCY_MODEL_REFERENCE;
  const heroIsCombo = !!activeHeroPhoto && activeHeroPhoto.layer === 'combo';
  const shootCompanion = dolls.find(doll => doll.id === shootCompanionId && doll.id !== activeDoll.id) ?? null;
  useEffect(() => {
    if (shootCompanionId && !shootCompanion) setShootCompanionId(null);
  }, [shootCompanionId, shootCompanion]);
  useEffect(() => {
    AsyncStorage.getItem(FAVORITE_ITEMS_KEY).then(raw => {
      try {
        const parsed = raw ? JSON.parse(raw) : [];
        setFavoriteIds(Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string') : []);
      } catch {
        setFavoriteIds([]);
      }
    });
    AsyncStorage.getItem(SEEN_ITEMS_KEY).then(raw => {
      try {
        const parsed = raw ? JSON.parse(raw) : null;
        setSeenItemIds(Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string') : unlockedIds);
      } catch {
        setSeenItemIds(unlockedIds);
      }
    });
  }, []);
  const seenIds = seenItemIds ?? unlockedIds;
  const previewSlot = hoverSlot ?? selectedSlot;
  const toggleFavorite = useCallback((itemId: string) => {
    setFavoriteIds(prev => {
      const next = prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId];
      AsyncStorage.setItem(FAVORITE_ITEMS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  const markSeen = useCallback((itemId: string) => {
    setSeenItemIds(prev => {
      const base = prev ?? unlockedIds;
      if (base.includes(itemId)) return base;
      const next = [...base, itemId];
      AsyncStorage.setItem(SEEN_ITEMS_KEY, JSON.stringify(next));
      return next;
    });
  }, [unlockedIds]);
  const selectSlot = (slot: EquipSlot) => {
    setSelectedSlot(slot);
    const group = slot === 'layer' ? CLOSET_TABS.find(t => t.id === 'outfit') : CLOSET_TABS.find(t => t.slots.includes(slot));
    if (group) setCTab(group.id);
  };
  const activePose = POSE_PRESETS[poseIndex % POSE_PRESETS.length] ?? POSE_PRESETS[0];
  const cyclePose = () => setPoseIndex(index => (index + 1) % POSE_PRESETS.length);
  const selectPose = (index: number) => setPoseIndex(Math.max(0, Math.min(POSE_PRESETS.length - 1, index)));
  const changeShootMode = (mode: ShootMode) => {
    setShootMode(mode);
    if (mode === 'custom') setSceneBuilderOpen(true);
  };
  const startShoot = (layer: 'full' | 'underwear' | 'outerwear' | 'combo' = 'combo') => {
    const prompt =
      shootMode === 'custom'
        ? scenePrompt(sceneDraft)
        : shootMode === 'random'
        ? randomScenePrompt()
        : activeContext === 'velvet'
          ? 'private Intimate Velvet fitting-room generation: premium adult boutique mirror setup, centered subject, tasteful intimate styling, outfit details easy to see'
          : 'Cotton Club dressing room generation: clean premium fashion mirror setup, centered subject, pink-and-white styling, outfit details easy to see';
    const companionPrompt = shootCompanion ? companionShootPrompt(shootCompanion, equipped) : '';
    onRegenerate(withPosePrompt([prompt, companionPrompt].filter(Boolean).join(', '), activePose, equipped), layer, shootCompanion ?? undefined);
  };
  const startCustomShoot = () => {
    setSceneBuilderOpen(false);
    const companionPrompt = shootCompanion ? companionShootPrompt(shootCompanion, equipped) : '';
    onRegenerate(withPosePrompt([scenePrompt(sceneDraft), companionPrompt].filter(Boolean).join(', '), activePose, equipped), 'combo', shootCompanion ?? undefined);
  };
  const openDollEditor = (draft?: DollProfile | null) => {
    setDollEditorDraft(draft ?? null);
    setDollEditorOpen(true);
  };
  const closeDollEditor = () => {
    setDollEditorOpen(false);
    setDollEditorDraft(null);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      presentationStyle="overFullScreen"
      onRequestClose={onClose}>
      <View style={s.menuOverlay}>
        <Pressable style={[s.menuBackdrop, isVelvet && s.menuBackdropVelvet]} onPress={onClose} />
        <View style={[s.menuSheet, isVelvet && s.menuSheetVelvet, { width: sheetWidth }]}>
        {isVelvet ? (
          <View pointerEvents="none" style={s.velvetCurtainOverlay}>
            {Array.from({ length: 9 }).map((_, index) => (
              <View key={`velvet-curtain-${index}`} style={[s.velvetCurtainFold, index % 2 ? s.velvetCurtainFoldDark : s.velvetCurtainFoldLight]} />
            ))}
          </View>
        ) : null}

        <View style={[s.classicHeader, { paddingTop: Math.max(12, insets.top) }]}>
          <View style={s.classicBrandRow}>
            <View><Text style={s.classicEyebrow}>YOUR FASHION PLAYGROUND</Text><Text style={s.classicTitle}>Cotton Club</Text></View>
            <Text style={s.classicWallet}>{economy.coins} coins · {economy.hype} hype · Level {level}</Text>
          </View>
          <View style={s.classicNav}>
            {(['closet', 'feed', 'story'] as MenuTab[]).map(t => (
              <Pressable key={t} accessibilityRole="button" accessibilityLabel={t === 'closet' ? 'Closet' : t === 'feed' ? 'Feed' : 'Story'} onPress={() => setTab(t)} style={[s.classicNavButton, tab === t && s.classicNavActive]}>
                <Text style={s.classicButtonText}>{t === 'closet' ? 'Closet' : t === 'feed' ? 'Feed' : 'Story'}</Text>
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" onPress={onPlayMatch} style={s.classicNavButton}><Text style={s.classicButtonText}>Match-3</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={onOpenStudio} style={s.classicNavButton}><Text style={s.classicButtonText}>Studio</Text></Pressable>
          </View>
          <View style={s.classicNav}>
            <Pressable onPress={() => setActiveContext('cotton')} style={[s.classicLane, !isVelvet && s.classicNavActive]}><Text style={s.classicButtonText}>Cotton Club</Text><Text style={s.classicSmall}>Everyday outfits & accessories</Text></Pressable>
            <Pressable onPress={() => setActiveContext('velvet')} style={[s.classicLane, isVelvet && s.classicNavActive]}><Text style={s.classicButtonText}>Intimate Velvet</Text><Text style={s.classicSmall}>Your private boutique wardrobe</Text></Pressable>
          </View>
        </View>

        <ScrollView style={s.menuBody} scrollEnabled={!bodyScrollLocked} showsVerticalScrollIndicator={false}>
          <DollPicker dolls={dolls} activeDoll={activeDoll} gallery={gen.gallery}
            onSelect={onSelectDoll} onEdit={id => openDollEditor(dolls.find(d => d.id === id))}
            onShowHistory={id => { onSelectDoll(id); setTab('closet'); }}
            onCreateNew={() => openDollEditor(null)} onRemove={onRemoveDoll} />


          {/* ─ CLOSET ─ */}
          {tab === 'closet' ? (
            <>
              {isVelvet ? (
                <View style={{ paddingHorizontal: 14, paddingTop: 10 }}>
                  <View style={s.velvetMasthead}>
                    <View style={s.velvetMastheadCopy}>
                      <Text style={s.velvetKicker}>Private Boutique</Text>
                      <Text style={s.velvetTitle}>Intimate Velvet</Text>
                      <Text style={s.velvetCopy}>Dark purple silk bags, rose-gold trim, and mystery pieces Cotton Club keeps tucked away.</Text>
                    </View>
                    <VelvetBoutiqueBag />
                  </View>
                </View>
              ) : null}

              <RPGCloset
                equipped={equipped}
                doll={activeDoll}
                dolls={dolls}
                contextMode={activeContext}
                selectedSlot={previewSlot}
                onSelectSlot={selectSlot}
                onOpenDollEditor={() => openDollEditor(null)}
                onCycleLocation={onCycleDollLocation}
                imageSource={heroSource}
                imageIsCombo={heroIsCombo}
                imageComboLayout={activeHeroPhoto?.comboLayout ?? 'auto'}
                activePhoto={activeHeroPhoto}
                onMakeProfilePhoto={onSetDollProfilePhoto}
                gen={gen}
                photoshootReady={photoshootReady}
                onPhotoshoot={(layer) => startShoot(layer)}
                companionDollId={shootCompanionId}
                onSetCompanionDollId={setShootCompanionId}
                onUsePastShoot={onUsePastShoot}
                onPhotoScrollLockChange={setBodyScrollLocked}
                workbench={(
                  <ClosetWorkbench
                    activeTab={workbenchTab}
                    onTabChange={setWorkbenchTab}
                    selectedSlot={selectedSlot}
                    onSelectSlot={selectSlot}
                    onHoverSlot={setHoverSlot}
                    equipped={equipped}
                    catalogItems={contextUnlockedItems}
                    contextMode={activeContext}
                    favoriteIds={favoriteIds}
                    seenItemIds={seenIds}
                    onEquip={onEquip}
                    onClearSlot={onClearSlot}
                    onToggleFavorite={toggleFavorite}
                    onMarkSeen={markSeen}
                    sceneDraft={sceneDraft}
                    onSceneChange={setSceneDraft}
                    shootMode={shootMode}
                    onShootModeChange={changeShootMode}
                    pose={activePose}
                    onCyclePose={cyclePose}
                    onSelectPose={selectPose}
                    onOpenSceneBuilder={() => setSceneBuilderOpen(true)}
                    onRandomizeFit={() => onRandomizeFit(contextUnlockedItems, activeContext)}
                    onClearAll={onClearAll}
                  />
                )}
              />

              <DollEditor
                visible={dollEditorOpen}
                doll={dollEditorDraft ?? activeDoll}
                dolls={dolls}
                onSave={onSaveDoll}
                onSelect={onSelectDoll}
                onClose={closeDollEditor}
              />

              <SceneBuilderModal
                visible={sceneBuilderOpen}
                draft={sceneDraft}
                onChange={setSceneDraft}
                onClose={() => setSceneBuilderOpen(false)}
                onStart={startCustomShoot}
              />
            </>
          ) : null}

          {/* ─ FEED ─ */}
          {tab === 'feed' ? (
            <View style={s.section}>
              <ClubFeed
                dolls={dolls}
                activeDoll={activeDoll}
                gen={gen}
                allItems={allItems}
                equipped={equipped}
              />
            </View>
          ) : null}

          {/* ─ STORY ─ */}
          {tab === 'story' ? (
            <>
              <View style={s.section}>
                <Text style={s.sectionLabel}>Story Arcs</Text>
                {STORY_ARCS.map(arc => (
                  <View key={arc.id} style={s.row}>
                    <View style={[s.dot, arc.unlockLevel <= level && s.dotOpen]} />
                    <View style={s.rowBody}>
                      <Text style={s.rowTitle}>{arc.title}</Text>
                      <Text style={s.rowSub}>{arc.logline}</Text>
                      <Text style={s.rowUnlock}>Unlocks: {arc.unlocks.join(', ')}</Text>
                    </View>
                  </View>
                ))}
              </View>
              <View style={s.section}>
                <Text style={s.sectionLabel}>Streak Rewards</Text>
                {STREAK_REWARDS.map(r => (
                  <View key={r.days} style={s.row}>
                    <View style={[s.rewardDay, r.days <= streak && s.rewardDayOn]}>
                      <Text style={[s.rewardDayTxt, r.days <= streak && s.rewardDayTxtOn]}>{r.days}</Text>
                    </View>
                    <View style={s.rowBody}>
                      <Text style={s.rowTitle}>{r.name}</Text>
                      <Text style={s.rowSub}>{r.reward}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          <View style={{ height: 48 }} />
        </ScrollView>
        <MuseSwitcherModal
          visible={museSwitcherOpen}
          dolls={dolls}
          activeDoll={activeDoll}
          gallery={gen.gallery}
          onSelect={onSelectDoll}
          onClose={() => setMuseSwitcherOpen(false)}
        />
        <SceneLibraryModal
          visible={sceneLibraryOpen}
          draft={sceneDraft}
          onPick={(nextDraft) => {
            setSceneDraft(nextDraft);
            setShootMode('custom');
            setWorkbenchTab('outfit');
          }}
          onClose={() => setSceneLibraryOpen(false)}
        />
        </View>
      </View>
    </Modal>
  );
}

// ─── Avatar generation hook ──────────────────────────────────────────────────

type GenState = {
  uri: string | null;
  pending: GeneratedPhoto | null;
  gallery: GeneratedPhoto[];
  loading: boolean;
  error: string | null;
};

function dollToDescriptor(doll?: DollProfile) {
  if (!doll) return undefined;
  return {
    name: doll.name,
    age: doll.age,
    ethnicity: ethnicityPromptFor(doll.ethnicity),
    skinTone: doll.skinTone,
    hairStyle: doll.hairStyle,
    hairColor: doll.hairColor,
    hairLength: doll.hairLength,
    hairTexture: doll.hairTexture,
    height: doll.height,
    weight: doll.weight,
    bust: doll.bust,
    hips: doll.hips,
    face: doll.face,
    vibe: doll.vibe,
    features: doll.features,
    inspirationUri: doll.inspirationUri,
  };
}

function useGeneratedAvatar(equipped: Equipped, activeDoll?: DollProfile, generationQuality: GenerationQuality = 'cheap'): GenController {
  const [state, setState] = useState<GenState>({
    uri: null,
    pending: null,
    gallery: [],
    loading: false,
    error: null,
  });
  const generationRun = useRef(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      AsyncStorage.getItem(SAVED_AVATAR_KEY),
      AsyncStorage.getItem(PHOTO_GALLERY_KEY),
    ]).then(([savedUri, rawGallery]) => {
      if (cancelled) return;
      let gallery: GeneratedPhoto[] = [];
      try {
        gallery = rawGallery ? JSON.parse(rawGallery) : [];
      } catch {
        gallery = [];
      }
      const stableGallery = Array.isArray(gallery)
        ? gallery.filter(photo => isStablePhotoUri(photo?.uri))
        : [];
      if (stableGallery.length !== gallery.length) {
        AsyncStorage.setItem(PHOTO_GALLERY_KEY, JSON.stringify(stableGallery));
      }
      if (savedUri && !isStablePhotoUri(savedUri)) {
        AsyncStorage.removeItem(SAVED_AVATAR_KEY);
      }
      setState(s => ({
        ...s,
        uri: isStablePhotoUri(savedUri) ? savedUri : null,
        gallery: stableGallery,
      }));
    });
    return () => { cancelled = true; };
  }, []);

  const startGeneration = useCallback(async (
    targetEquipped: Equipped,
    promptPatch?: string,
    layer: 'full' | 'underwear' | 'outerwear' | 'combo' = 'full',
    companionDoll?: DollProfile,
  ) => {
    const runId = generationRun.current + 1;
    generationRun.current = runId;
    const dollDesc = dollToDescriptor(activeDoll);
    const companionDesc = dollToDescriptor(companionDoll);
    console.log('[hook] startGeneration runId=' + runId, 'layer=' + layer, 'doll=' + (activeDoll?.name || 'none'), 'companion=' + (companionDoll?.name || 'none'));
    console.log('[hook] selected wardrobe', Object.entries(targetEquipped)
      .filter(([, item]) => !!item)
      .map(([slot, item]) => `${slot}:${item!.name}`)
      .join(' | '));
    setState(s => ({ ...s, loading: true, error: null, pending: null }));

    let result: Awaited<ReturnType<typeof generateAvatar>>;
    let underwearUri: string | undefined;
    try {
      const firstLayer = layer === 'combo' ? 'outerwear' : layer;
      await AsyncStorage.removeItem(genCacheKey(targetEquipped, promptPatch, firstLayer, dollDesc, companionDesc, generationQuality));
      result = await generateAvatar(targetEquipped, { promptPatch, force: true, layer: firstLayer, doll: dollDesc, companion: companionDesc, qualityMode: generationQuality });
      if (layer === 'combo' && result.status !== 'error' && isStablePhotoUri(result.uri) && generationRun.current === runId) {
        await AsyncStorage.removeItem(genCacheKey(targetEquipped, promptPatch, 'underwear', dollDesc, companionDesc, generationQuality));
        const inner = await generateAvatar(targetEquipped, { promptPatch, force: true, layer: 'underwear', doll: dollDesc, companion: companionDesc, qualityMode: generationQuality });
        if (inner.status === 'error') throw new Error(`Dressed photo completed, but underwear photo failed: ${inner.reason} No automatic retry was made.`);
        if (!isStablePhotoUri(inner.uri)) throw new Error('Underwear photo could not be stored. No automatic retry was made.');
        underwearUri = inner.uri;
      }
    } catch (error: any) {
      console.log('[hook] generation threw before result', error?.message || error);
      if (generationRun.current === runId) {
        setState(s => ({
          ...s,
          loading: false,
          error: error?.message || 'Generation stopped before the image request completed. Try again.',
        }));
      }
      return;
    }
    console.log('[hook] gen returned', result.status, 'runId=' + runId, 'current=' + generationRun.current);
    if (generationRun.current !== runId) {
      console.log('[hook] superseded — leaving loading state to newer run');
      return;
    }

    if (result.status === 'error') {
      console.log('[hook] error path:', result.reason);
      setState(s => ({ ...s, loading: false, error: result.reason }));
      return;
    }
    if (!isStablePhotoUri(result.uri)) {
      console.log('[hook] unstable uri', result.uri.slice(0, 80));
      setState(s => ({
        ...s,
        loading: false,
        error: 'The generator returned a remote image that could not be stored safely. Try again; cached blank URLs were cleared.',
      }));
      return;
    }

    const prompts = buildPrompts(targetEquipped, promptPatch, layer, dollDesc, companionDesc);
    const layerSuffix =
      layer === 'underwear' ? ' (underneath)' :
      layer === 'outerwear' ? ' (going out)' :
      layer === 'combo' ? ' (combo: clothes + no clothes)' : '';
    const photo: GeneratedPhoto = {
      id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      uri: result.uri,
      underwearUri,
      prompt: prompts.positive,
      negative: prompts.negative,
      promptPatch: ((promptPatch?.trim() || '') + layerSuffix + (companionDoll ? ` (with ${companionDoll.name})` : '')).trim() || undefined,
      createdAt: new Date().toISOString(),
      equippedIds: equippedIds(targetEquipped),
      layer,
      comboLayout: undefined,
      dollId: activeDoll?.id,
    };

    console.log('[hook] success — opening pending modal, uri size=' + result.uri.length);
    setState(prev => {
      const gallery = [photo, ...prev.gallery.filter(p => p.uri !== photo.uri)].slice(0, 36);
      AsyncStorage.setItem(PHOTO_GALLERY_KEY, JSON.stringify(gallery)).catch(err => {
        console.log('[hook] AsyncStorage gallery write failed:', err?.message);
      });
      AsyncStorage.setItem(SAVED_AVATAR_KEY, photo.uri).catch(err => {
        console.log('[hook] AsyncStorage avatar write failed:', err?.message);
      });
      return { ...prev, uri: photo.uri, pending: photo, gallery, loading: false, error: null };
    });
  }, [activeDoll, generationQuality]);

  const regenerate = useCallback((promptPatch?: string, layer: 'full' | 'underwear' | 'outerwear' | 'combo' = 'full', companionDoll?: DollProfile) => {
    return startGeneration(equipped, promptPatch, layer, companionDoll);
  }, [equipped, startGeneration]);

  const savePending = useCallback(() => {
    setState(prev => {
      if (!prev.pending || !isStablePhotoUri(prev.pending.uri)) return prev;
      AsyncStorage.setItem(SAVED_AVATAR_KEY, prev.pending.uri);
      return { ...prev, uri: prev.pending.uri, pending: null, error: null };
    });
  }, []);

  const closePending = useCallback(() => {
    generationRun.current += 1;
    setState(prev => ({ ...prev, pending: null, error: null, loading: false }));
  }, []);

  const usePhoto = useCallback((photo: GeneratedPhoto) => {
    if (!isStablePhotoUri(photo.uri)) return;
    AsyncStorage.setItem(SAVED_AVATAR_KEY, photo.uri);
    setState(prev => ({ ...prev, uri: photo.uri, error: null }));
  }, []);

  const deletePhoto = useCallback((photo: GeneratedPhoto) => {
    setState(prev => {
      const gallery = prev.gallery.filter(p => p.id !== photo.id);
      AsyncStorage.setItem(PHOTO_GALLERY_KEY, JSON.stringify(gallery));
      if (prev.uri === photo.uri) AsyncStorage.removeItem(SAVED_AVATAR_KEY);
      return {
        ...prev,
        gallery,
        pending: prev.pending?.id === photo.id ? null : prev.pending,
        uri: prev.uri === photo.uri ? null : prev.uri,
      };
    });
  }, []);

  const rerunPhoto = useCallback((photo: GeneratedPhoto, promptPatch: string) => {
    return startGeneration(equippedFromIds(photo.equippedIds), promptPatch);
  }, [startGeneration]);

  const generateForDoll = useCallback(async (
    doll: DollProfile,
    targetEquipped: Equipped,
    promptPatch?: string,
    layer: 'full' | 'underwear' | 'outerwear' | 'combo' = 'combo',
  ): Promise<GeneratedPhoto | null> => {
    const dollDesc = dollToDescriptor(doll);
    console.log('[hook] generateForDoll', doll.name, 'layer=' + layer);
    setState(s => ({ ...s, loading: true, error: null }));
    let result: Awaited<ReturnType<typeof generateAvatar>>;
    try {
      await AsyncStorage.removeItem(genCacheKey(targetEquipped, promptPatch, layer, dollDesc, undefined, generationQuality));
      result = await generateAvatar(targetEquipped, { promptPatch, force: true, layer, doll: dollDesc, qualityMode: generationQuality });
    } catch (error: any) {
      console.log('[hook] generateForDoll threw before result', error?.message || error);
      setState(s => ({
        ...s,
        loading: false,
        error: error?.message || 'Generation stopped before the image request completed. Try again.',
      }));
      return null;
    }
    if (result.status === 'error') {
      setState(s => ({ ...s, loading: false, error: result.reason }));
      return null;
    }
    if (!isStablePhotoUri(result.uri)) {
      setState(s => ({
        ...s,
        loading: false,
        error: 'The generator returned an image that could not be stored safely. Try again.',
      }));
      return null;
    }
    const prompts = buildPrompts(targetEquipped, promptPatch, layer, dollDesc);
    const photo: GeneratedPhoto = {
      id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      uri: result.uri,
      prompt: prompts.positive,
      negative: prompts.negative,
      promptPatch: ((promptPatch?.trim() || '') + (layer === 'combo' ? ' (muse chooser clothes/no-clothes combo)' : '')).trim() || undefined,
      createdAt: new Date().toISOString(),
      equippedIds: equippedIds(targetEquipped),
      layer,
      comboLayout: layer === 'combo' ? 'diptych' : undefined,
      dollId: doll.id,
    };
    setState(prev => {
      const gallery = [photo, ...prev.gallery.filter(p => p.uri !== photo.uri)].slice(0, 64);
      AsyncStorage.setItem(PHOTO_GALLERY_KEY, JSON.stringify(gallery)).catch(err => {
        console.log('[hook] AsyncStorage gallery write failed:', err?.message);
      });
      if (doll.id === activeDoll?.id) {
        AsyncStorage.setItem(SAVED_AVATAR_KEY, photo.uri).catch(err => {
          console.log('[hook] AsyncStorage avatar write failed:', err?.message);
        });
      }
      return {
        ...prev,
        gallery,
        uri: doll.id === activeDoll?.id ? photo.uri : prev.uri,
        loading: false,
        error: null,
      };
    });
    return photo;
  }, [activeDoll?.id, generationQuality]);

  return {
    ...state,
    regenerate,
    savePending,
    closePending,
    usePhoto,
    deletePhoto,
    rerunPhoto,
    generateForDoll,
  };
}

// ─── App Content ──────────────────────────────────────────────────────────────

function AppContent() {
  const insets = useSafeAreaInsets();

  const [bars]                        = useState(INITIAL_BARS);
  const [day,         setDay]         = useState(1);
  const [streak]                      = useState(1);
  const [xp,          setXp]          = useState(0);
  const [level,       setLevel]       = useState(1);
  const [tokens,      setTokens]      = useState(120);
  const [unlockedIds, setUnlockedIds] = useState<string[]>(STARTER_UNLOCKS);
  const [duplicates,  setDuplicates]  = useState<Record<string, number>>({});
  const [customItems, setCustomItems] = useState<GlowItem[]>([]);
  const [customCollections, setCustomCollections] = useState<CustomCollection[]>([]);
  const [savedFits, setSavedFits] = useState<SavedFit[]>([]);
  const [economy, setEconomy] = useState<EconomyState>(() => createInitialEconomyState());
  const [wheelPrize, setWheelPrize] = useState<WheelPrize | null>(null);
  const [setCelebration, setSetCelebration] = useState<CustomCollection | null>(null);
  const [dolls,       setDolls]       = useState<DollProfile[]>(STARTER_DOLLS);
  const [activeDollId, setActiveDollId] = useState(DEFAULT_DOLL.id);
  const [equipped,    setEquipped]    = useState<Equipped>(() =>
    GLOW_ITEMS.filter(i => STARTER_UNLOCKS.includes(i.id))
      .reduce<Equipped>((a, i) => ({ ...a, [i.slot]: i }), {})
  );
  const [menuOpen,    setMenuOpen]    = useState(() => {
    const initialHash = (globalThis as any)?.location?.hash;
    return initialHash !== '#match' && initialHash !== '#studio';
  });
  const [loaded,      setLoaded]      = useState(false);
  const [gameMode,    setGameMode]    = useState<GameMode>(() => {
    const initialHash = (globalThis as any)?.location?.hash;
    return initialClassicMode(initialHash || '');
  });
  const [generationQuality, setGenerationQuality] = useState<GenerationQuality>('cheap');
  const [profileCropPhoto, setProfileCropPhoto] = useState<GeneratedPhoto | null>(null);
  const [retailPilotGiftVisible, setRetailPilotGiftVisible] = useState(false);
  const [retailPilotGiftChecked, setRetailPilotGiftChecked] = useState(false);

  const activeDoll = dolls.find(doll => doll.id === activeDollId) ?? dolls[0] ?? DEFAULT_DOLL;
  const allItems = [...GLOW_ITEMS, ...customItems];
  const retailPilotItems = allItems.filter(item => item.tags.includes(RETAIL_PILOT_TAG));
  const generationEquipped = { storyKey: dollPromptItem(activeDoll), ...equipped };
  const gen = useGeneratedAvatar(generationEquipped, activeDoll, generationQuality);
  const [musePhotoFillLoading, setMusePhotoFillLoading] = useState(false);
  const [musePhotoLoadingIds, setMusePhotoLoadingIds] = useState<string[]>([]);
  const viewportWidth = Math.min(SW, (globalThis as any).innerWidth || SW);
  const contentWidth = Math.min(viewportWidth - 24, 366);
  const currentMapIndex = Math.min(MATCH_LEVELS.length - 1, Math.max(0, level - 1));

  // ─ Load save ─
  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(SAVE_KEY),
      AsyncStorage.getItem(DOLLS_KEY),
      AsyncStorage.getItem(CUSTOM_COLLECTIONS_KEY),
      AsyncStorage.getItem(SAVED_FITS_KEY),
      AsyncStorage.getItem(ECONOMY_SAVE_KEY),
      AsyncStorage.getItem(DOLL_SEED_VERSION_KEY),
    ]).then(([raw, dollRaw, collectionRaw, savedFitsRaw, economyRaw, dollSeedVersion]) => {
      let savedCustomItems: GlowItem[] = [];
      if (economyRaw) {
        try {
          setEconomy(normalizeEconomyState(JSON.parse(economyRaw)));
        } catch {/* corrupt economy */}
      }
      if (collectionRaw) {
        try {
          const saved = JSON.parse(collectionRaw);
          if (Array.isArray(saved.collections)) setCustomCollections(saved.collections);
          if (Array.isArray(saved.items)) {
            savedCustomItems = saved.items;
            setCustomItems(savedCustomItems);
          }
        } catch {/* corrupt collections */}
      }
      if (savedFitsRaw) {
        try {
          const saved = JSON.parse(savedFitsRaw);
          if (Array.isArray(saved)) setSavedFits(saved);
        } catch {/* corrupt saved fits */}
      }
      const itemPool = [...GLOW_ITEMS, ...savedCustomItems];
      if (dollRaw) {
        try {
          const saved = JSON.parse(dollRaw);
          if (Array.isArray(saved.dolls) && saved.dolls.length) {
            const savedDolls = saved.dolls
              .filter((d: DollProfile) => d?.id !== 'anthony')
              .map((d: DollProfile) => ({ ...DEFAULT_DOLL, ...d, age: clampAdultAge(d.age) }));
            const nextDolls: DollProfile[] = dollSeedVersion === MIA_JADE_SEED_VERSION ? savedDolls : mergeStarterDolls(savedDolls);
            setDolls(nextDolls);
            const nextActiveId = saved.activeDollId && nextDolls.some(doll => doll.id === saved.activeDollId)
              ? saved.activeDollId
              : nextDolls[0]?.id ?? DEFAULT_DOLL.id;
            setActiveDollId(nextActiveId);
            if (dollSeedVersion !== MIA_JADE_SEED_VERSION) {
              AsyncStorage.setItem(DOLL_SEED_VERSION_KEY, MIA_JADE_SEED_VERSION);
            }
          }
        } catch {/* corrupt dolls */}
      } else if (dollSeedVersion !== MIA_JADE_SEED_VERSION) {
        AsyncStorage.setItem(DOLL_SEED_VERSION_KEY, MIA_JADE_SEED_VERSION);
      }
      if (raw) {
        try {
          const sv = JSON.parse(raw);
          if (sv.day)         setDay(sv.day);
          if (sv.xp != null)  setXp(sv.xp);
          if (sv.level)       setLevel(sv.level);
          if (sv.tokens != null) setTokens(sv.tokens);
          if (sv.unlockedIds) setUnlockedIds(Array.from(new Set([...sv.unlockedIds, ...savedCustomItems.map(item => item.id), ...STARTER_UNLOCKS])));
          if (sv.duplicates)  setDuplicates(sv.duplicates);
          if (sv.equipped) {
            const eq: Equipped = {};
            for (const [, id] of Object.entries(sv.equipped as Record<string, string>)) {
              const item = itemPool.find(i => i.id === id);
              if (item) eq[item.slot] = item;
            }
            setEquipped(eq);
          }
        } catch {/* corrupt save */}
      }
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(DOLLS_KEY, JSON.stringify({ dolls, activeDollId }));
  }, [loaded, dolls, activeDollId]);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(CUSTOM_COLLECTIONS_KEY, JSON.stringify({ collections: customCollections, items: customItems }));
  }, [loaded, customCollections, customItems]);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(SAVED_FITS_KEY, JSON.stringify(savedFits));
  }, [loaded, savedFits]);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(ECONOMY_SAVE_KEY, JSON.stringify(economy));
  }, [loaded, economy]);

  useEffect(() => {
    if (gameMode !== 'match') return;

    let player: AudioPlayer | null = createAudioPlayer(COUNTRY_LEVEL_SONG, {
      keepAudioSessionActive: true,
    });
    let disposed = false;
    const retryTimers: ReturnType<typeof setTimeout>[] = [];

    const startMusic = async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: false,
          shouldRouteThroughEarpiece: false,
          interruptionMode: 'mixWithOthers',
        });
        if (disposed || !player) return;
        player.loop = true;
        player.volume = 0.72;
        player.play();
        [450, 1200, 2400].forEach(delay => {
          const timer = setTimeout(() => {
            if (disposed || !player?.paused) return;
            player.play();
          }, delay);
          retryTimers.push(timer);
        });
      } catch (error) {
        console.warn('[audio] country stage music failed to start', error);
      }
    };

    startMusic();

    return () => {
      disposed = true;
      retryTimers.forEach(timer => clearTimeout(timer));
      player?.pause();
      player?.seekTo(0).catch?.(() => {});
      player?.remove();
      player = null;
    };
  }, [gameMode]);

  const persist = useCallback((state: {
    bars: Bars; day: number; streak: number; xp: number; level: number;
    tokens: number; unlockedIds: string[];
    duplicates: Record<string, number>; equipped: Equipped;
  }) => {
    const eqIds = Object.fromEntries(
      Object.entries(state.equipped).filter(([, v]) => v).map(([k, v]) => [k, v!.id])
    );
    AsyncStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, equipped: eqIds }));
  }, []);

  const openRetailPilotGift = useCallback(() => {
    const giftIds = retailPilotItems.map(item => item.id);
    if (!giftIds.length) return;
    const nextUnlocked = Array.from(new Set([...unlockedIds, ...giftIds]));
    const giftCollection: CustomCollection = {
      id: 'retail-pilot-gift-2026-05-14',
      name: 'Retail Pilot Gift',
      description: `${giftIds.length} new closet cards with matched sets and new fashion pieces.`,
      theme: 'Fresh boutique gift: random-fit rules now understand matching palettes, fabrics, vibes, and occasions.',
      itemIds: giftIds,
      createdAt: new Date().toISOString(),
    };
    setUnlockedIds(nextUnlocked);
    setRetailPilotGiftVisible(false);
    setRetailPilotGiftChecked(true);
    AsyncStorage.setItem(RETAIL_PILOT_GIFT_KEY, 'opened');
    persist({ bars, day, streak, xp, level, tokens, unlockedIds: nextUnlocked, duplicates, equipped });
    setSetCelebration(giftCollection);
  }, [retailPilotItems, unlockedIds, bars, day, streak, xp, level, tokens, duplicates, equipped, persist]);

  useEffect(() => {
    if (!loaded || retailPilotGiftChecked || !retailPilotItems.length) return;
    let cancelled = false;
    AsyncStorage.getItem(RETAIL_PILOT_GIFT_KEY).then(raw => {
      if (cancelled) return;
      const alreadyUnlocked = retailPilotItems.every(item => unlockedIds.includes(item.id));
      setRetailPilotGiftChecked(true);
      if (!raw && !alreadyUnlocked) {
        setRetailPilotGiftVisible(true);
      } else if (!raw && alreadyUnlocked) {
        AsyncStorage.setItem(RETAIL_PILOT_GIFT_KEY, 'opened');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [loaded, retailPilotGiftChecked, retailPilotItems.length, unlockedIds]);

  // ─ Equip ─
  const equip = useCallback((item: GlowItem) => {
    const applyEquip = (clearBaseLayers = false) => {
      const targetSlot = equipSlotForItem(item);
      const eq = { ...equipped, [targetSlot]: item };
      if (clearBaseLayers) {
        delete eq.bra;
        delete eq.panty;
      }
      if (item.tags.includes('full-attire')) {
        delete eq.bra;
        delete eq.panty;
        delete eq.pants;
        delete eq.shoes;
        delete eq.accessory;
        delete eq.swim;
        delete eq.hosiery;
        delete eq.layer;
      }
      if (['bra', 'panty', 'pants', 'shoes', 'accessory', 'swim', 'hosiery'].includes(item.slot)) {
        const fullAttire = Object.values(eq).find(equippedItem => equippedItem?.tags.includes('full-attire'));
        if (fullAttire) {
          delete eq.outfit;
          delete eq.layer;
        }
      }
      setEquipped(eq);
      persist({ bars, day, streak, xp, level, tokens, unlockedIds, duplicates, equipped: eq });
    };
    if (shouldPromptBaseLayerClear(item) && (equipped.bra || equipped.panty)) {
      const message = `${item.name} is a one-piece layer. Unequip bra and panties so it generates cleanly?`;
      if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
        applyEquip(window.confirm(message));
        return;
      }
      Alert.alert('One-piece layer', message, [
        { text: 'Keep them', style: 'cancel', onPress: () => applyEquip(false) },
        { text: 'Unequip', style: 'destructive', onPress: () => applyEquip(true) },
      ]);
      return;
    }
    const targetSlot = equipSlotForItem(item);
    const eq = { ...equipped, [targetSlot]: item };
    if (item.tags.includes('full-attire')) {
      for (const slot of ['bra', 'panty', 'pants', 'shoes', 'accessory', 'swim', 'hosiery', 'layer'] as EquipSlot[]) {
        delete eq[slot];
      }
    } else if (['bra', 'panty', 'pants', 'shoes', 'accessory', 'swim', 'hosiery'].includes(item.slot)) {
      const fullAttire = Object.values(eq).find(equippedItem => equippedItem?.tags.includes('full-attire'));
      if (fullAttire) {
        delete eq.outfit;
        delete eq.layer;
      }
    }
    setEquipped(eq);
    persist({ bars, day, streak, xp, level, tokens, unlockedIds, duplicates, equipped: eq });
  }, [equipped, bars, day, streak, xp, level, tokens, unlockedIds, duplicates, persist]);

  const clearSlot = useCallback((slot: EquipSlot) => {
    if (!isClearableSlot(slot)) return;
    const eq = { ...equipped };
    delete eq[slot];
    setEquipped(eq);
    persist({ bars, day, streak, xp, level, tokens, unlockedIds, duplicates, equipped: eq });
  }, [equipped, bars, day, streak, xp, level, tokens, unlockedIds, duplicates, persist]);

  const clearAll = useCallback(() => {
    const eq: Equipped = {};
    for (const item of Object.values(equipped)) {
      if (item && !isClearableSlot(item.slot)) eq[item.slot] = item;
    }
    setEquipped(eq);
    persist({ bars, day, streak, xp, level, tokens, unlockedIds, duplicates, equipped: eq });
  }, [equipped, bars, day, streak, xp, level, tokens, unlockedIds, duplicates, persist]);

  const saveDoll = useCallback((doll: DollProfile) => {
    const clean = { ...doll, age: clampAdultAge(doll.age), name: doll.name.trim() || 'Doll' };
    setDolls(prev => {
      const exists = prev.some(saved => saved.id === clean.id);
      return exists ? prev.map(saved => saved.id === clean.id ? clean : saved) : [...prev, clean];
    });
    setActiveDollId(clean.id);
  }, []);

  const removeDoll = useCallback((id: string) => {
    const target = dolls.find(doll => doll.id === id);
    if (!target) return;
    if (dolls.length <= 1) {
      Alert.alert('Keep one doll', 'Cotton Club needs at least one doll saved.');
      return;
    }

    const finishRemove = () => {
      setDolls(prev => {
        const next = prev.filter(doll => doll.id !== id);
        if (!next.length) return prev;
        setActiveDollId(current => current === id ? next[0].id : current);
        return next;
      });
    };

    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      if (window.confirm(`Remove ${target.name}? Saved shoot history stays stored, but this doll will leave your roster.`)) {
        finishRemove();
      }
      return;
    }

    Alert.alert('Remove doll?', `Remove ${target.name} from your Cotton Club roster?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: finishRemove },
    ]);
  }, [dolls]);

  const cycleDollLocation = useCallback(() => {
    setDolls(prev => prev.map(doll => {
      if (doll.id !== activeDollId) return doll;
      const index = DOLL_LOCATIONS.indexOf(doll.location);
      return { ...doll, location: DOLL_LOCATIONS[(index + 1) % DOLL_LOCATIONS.length] };
    }));
  }, [activeDollId]);

  const saveFit = useCallback((name: string) => {
    const fit: SavedFit = {
      id: `fit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      createdAt: new Date().toISOString(),
      dollId: activeDollId,
      equippedIds: equippedIds(equipped),
    };
    setSavedFits(prev => [fit, ...prev].slice(0, 40));
  }, [activeDollId, equipped]);

  const applySavedFit = useCallback((fit: SavedFit) => {
    const eq: Equipped = {};
    for (const [slot, id] of Object.entries(fit.equippedIds) as [EquipSlot, string][]) {
      const item = allItems.find(i => i.id === id);
      if (item && unlockedIds.includes(id)) eq[slot] = item;
    }
    setEquipped(eq);
    persist({ bars, day, streak, xp, level, tokens, unlockedIds, duplicates, equipped: eq });
  }, [allItems, unlockedIds, bars, day, streak, xp, level, tokens, duplicates, persist]);

  const randomizeFit = useCallback((items: GlowItem[], context: AppContext) => {
    const unlockedPool = allItems.filter(item => unlockedIds.includes(item.id));
    const eq = randomMuseEquipped(unlockedPool.length ? unlockedPool : items, context);
    if (equipped.hair) eq.hair = equipped.hair;
    if (equipped.hairColor) eq.hairColor = equipped.hairColor;
    setEquipped(eq);
    persist({ bars, day, streak, xp, level, tokens, unlockedIds, duplicates, equipped: eq });
  }, [allItems, unlockedIds, equipped.hair, equipped.hairColor, bars, day, streak, xp, level, tokens, duplicates, persist]);

  const usePastShoot = useCallback((photo: GeneratedPhoto) => {
    gen.usePhoto(photo);
    const eq: Equipped = {};
    for (const [slot, id] of Object.entries(photo.equippedIds) as [EquipSlot, string][]) {
      if (slot === 'storyKey') continue;
      const item = allItems.find(i => i.id === id);
      if (item && unlockedIds.includes(id)) eq[slot] = item;
    }
    setEquipped(eq);
    persist({ bars, day, streak, xp, level, tokens, unlockedIds, duplicates, equipped: eq });
  }, [allItems, unlockedIds, bars, day, streak, xp, level, tokens, duplicates, persist, gen]);

  const setDollProfilePhoto = useCallback((photo: GeneratedPhoto) => {
    if (!isStablePhotoUri(photo.uri)) return;
    const targetDollId = photo.dollId || activeDollId;
    setDolls(prev => prev.map(doll => (
      doll.id === targetDollId ? { ...doll, thumbnailUri: photo.uri } : doll
    )));
  }, [activeDollId]);

  const setDollProfilePhotoCrop = useCallback((photo: GeneratedPhoto, croppedUri: string) => {
    const safeUri = isStablePhotoUri(croppedUri) ? croppedUri : photo.uri;
    if (!isStablePhotoUri(safeUri)) return;
    const targetDollId = photo.dollId || activeDollId;
    setDolls(prev => prev.map(doll => (
      doll.id === targetDollId ? { ...doll, thumbnailUri: safeUri } : doll
    )));
  }, [activeDollId]);

  const generateMusePhoto = useCallback(async (dollId: string, index = 0) => {
    const doll = dolls.find(saved => saved.id === dollId);
    if (!doll) return null;
    setMusePhotoLoadingIds(prev => prev.includes(doll.id) ? prev : [...prev, doll.id]);
    try {
      const itemPool = allItems.filter(item => unlockedIds.includes(item.id));
      const randomEq = randomMuseEquipped(itemPool);
      const prompt = withPosePrompt(
        [
          `muse chooser profile refresh for ${doll.name}`,
          `location: ${doll.location}`,
          'generate a strict two-panel side-by-side diptych: left panel primary muse fully clothed, right panel the same primary muse in the selected matching bra/panty/base layers with no outerwear',
          'randomize a coordinated outfit and a matching bra and panty set, make it artful, polished, shareable, and Instagram editorial',
          'creative social-media color grade and confident model energy are mandatory',
        ].join(', '),
        POSE_PRESETS[index % POSE_PRESETS.length] ?? POSE_PRESETS[0],
        randomEq,
      );
      const targetEquipped = { storyKey: dollPromptItem(doll), ...randomEq };
      const photo = await gen.generateForDoll(doll, targetEquipped, prompt, 'combo');
      if (photo) {
        setDolls(prev => prev.map(saved => (
          saved.id === doll.id ? { ...saved, thumbnailUri: photo.uri } : saved
        )));
      }
      return photo;
    } finally {
      setMusePhotoLoadingIds(prev => prev.filter(id => id !== doll.id));
    }
  }, [allItems, dolls, gen, unlockedIds]);

  const fillMusePhotos = useCallback(async () => {
    if (musePhotoFillLoading) return;
    setMusePhotoFillLoading(true);
    try {
      for (let index = 0; index < dolls.length; index += 1) {
        await generateMusePhoto(dolls[index].id, index);
      }
    } finally {
      setMusePhotoFillLoading(false);
    }
  }, [dolls, generateMusePhoto, musePhotoFillLoading]);

  const addCollection = useCallback((draft: CollectionDraft) => {
    const nextItems = [
      ...customItems.filter(item => !draft.itemIds.includes(item.id)),
      ...draft.items,
    ];
    const collection: CustomCollection = {
      id: draft.id,
      name: draft.name,
      description: draft.description,
      theme: draft.theme,
      itemIds: draft.itemIds,
      createdAt: draft.createdAt,
    };
    const nextCollections = [
      ...customCollections.filter(existing => existing.id !== collection.id),
      collection,
    ];
    const nextUnlockedIds = Array.from(new Set([...unlockedIds, ...draft.itemIds]));
    setCustomItems(nextItems);
    setCustomCollections(nextCollections);
    setUnlockedIds(nextUnlockedIds);
    setSetCelebration(collection);
    persist({ bars, day, streak, xp, level, tokens, unlockedIds: nextUnlockedIds, duplicates, equipped });
  }, [customItems, customCollections, unlockedIds, bars, day, streak, xp, level, tokens, duplicates, equipped, persist]);

  const craftStudioRecipe = useCallback((recipe: StudioRecipe) => {
    if (!canCraftRecipe(economy, recipe)) return;
    const item = recipeToGlowItem(recipe);
    const nextItems = customItems.some(existing => existing.id === item.id) ? customItems : [...customItems, item];
    const collection: CustomCollection = {
      id: 'studio-crafted-collection',
      name: 'Studio Crafted',
      description: 'Garments made from match-stage materials and ready for ad campaigns.',
      theme: 'Broad recipe-driven garments that image generation can recreate consistently.',
      itemIds: Array.from(new Set([...economy.craftedItemIds, recipe.id])),
      createdAt: new Date().toISOString(),
    };
    const nextCollections = [
      ...customCollections.filter(existing => existing.id !== collection.id),
      collection,
    ];
    const nextUnlockedIds = Array.from(new Set([...unlockedIds, recipe.id]));
    setEconomy(prev => craftRecipe(prev, recipe));
    setCustomItems(nextItems);
    setCustomCollections(nextCollections);
    setUnlockedIds(nextUnlockedIds);
    setSetCelebration(collection);
    persist({ bars, day, streak, xp, level, tokens, unlockedIds: nextUnlockedIds, duplicates, equipped });
  }, [economy, customItems, customCollections, unlockedIds, bars, day, streak, xp, level, tokens, duplicates, equipped, persist]);

  const runStudioCampaign = useCallback((recipe: StudioRecipe) => {
    setEconomy(prev => campaignForRecipe(prev, recipe));
  }, []);

  const spendMatchCoins = useCallback((amount: number) => {
    if (economy.coins < amount) return false;
    setEconomy(prev => ({ ...prev, coins: Math.max(0, prev.coins - amount) }));
    return true;
  }, [economy.coins]);

  const completeMatchLevel = useCallback((matchLevel: MatchLevel, bonus?: MatchCompletionBonus) => {
    const partialRatio = Math.max(0, Math.min(1, bonus?.partialRatio ?? 1));
    if (partialRatio < 1) {
      setEconomy(prev => {
        if (!matchLevel.economyRewards) return prev;
        const partialReward = {
          coins: Math.max(0, Math.floor(matchLevel.economyRewards.coins * partialRatio)),
          hype: Math.max(0, Math.floor(matchLevel.economyRewards.hype * partialRatio)),
          materials: Object.fromEntries(
            Object.entries(matchLevel.economyRewards.materials).map(([id, amount]) => [id, Math.max(0, Math.ceil((amount || 0) * partialRatio))]),
          ) as MaterialWallet,
        };
        return addEconomyReward(prev, partialReward);
      });
      return;
    }
    const rewardIds = matchLevel.reward.lootBagAdds.filter(id => allItems.some(item => item.id === id));
    const firstClear = !economy.completedMatchLevelIds.includes(matchLevel.id);
    const prize = (firstClear || bonus?.guaranteedPrize) ? pickWeightedRecipe(matchLevel.id, unlockedIds) : null;
    const prizeItem = prize ? recipeToGlowItem(prize.recipe) : null;
    const nextUnlockedIds = Array.from(new Set([...unlockedIds, ...rewardIds, ...(prizeItem ? [prizeItem.id] : [])]));
    if (prizeItem) {
      setCustomItems(current => current.some(item => item.id === prizeItem.id) ? current : [...current, prizeItem]);
      setCustomCollections(current => {
        const existing = current.find(collection => collection.id === 'western-wheel-pulls');
        const itemIds = Array.from(new Set([...(existing?.itemIds || []), prizeItem.id]));
        const collection: CustomCollection = {
          id: 'western-wheel-pulls',
          name: 'Western Wheel Pulls',
          description: 'First-clear western fashion prizes won from match-stage wheels.',
          theme: 'Weighted boutique pulls: basics are common, premium statement pieces are rarer.',
          itemIds,
          createdAt: existing?.createdAt || new Date().toISOString(),
        };
        return [...current.filter(item => item.id !== collection.id), collection];
      });
      setWheelPrize(prize);
    }
    const nextXp = xp + matchLevel.rewards.glowXp;
    const nextTokens = tokens + matchLevel.rewards.bagTickets;
    const nextLevel = Math.max(level, matchLevel.id + 1);
    setUnlockedIds(nextUnlockedIds);
    setXp(nextXp);
    setTokens(nextTokens);
    setLevel(nextLevel);
    setEconomy(prev => {
      const rewardMultiplier = Math.max(1, bonus?.materialMultiplier || 1);
      const boostedReward = matchLevel.economyRewards ? {
        ...matchLevel.economyRewards,
        materials: Object.fromEntries(
          Object.entries(matchLevel.economyRewards.materials).map(([id, amount]) => [id, (amount || 0) * rewardMultiplier]),
        ) as MaterialWallet,
      } : null;
      const withRewards = boostedReward ? addEconomyReward(prev, boostedReward) : prev;
      return {
        ...withRewards,
        craftedItemIds: prizeItem ? Array.from(new Set([...withRewards.craftedItemIds, prizeItem.id])) : withRewards.craftedItemIds,
        completedMatchLevelIds: firstClear ? Array.from(new Set([...withRewards.completedMatchLevelIds, matchLevel.id])) : withRewards.completedMatchLevelIds,
      };
    });
    const completed = firstNewCompletedCollection(allItems, unlockedIds, nextUnlockedIds);
    if (completed) setSetCelebration(completed);
    persist({ bars, day, streak, xp: nextXp, level: nextLevel, tokens: nextTokens, unlockedIds: nextUnlockedIds, duplicates, equipped });
  }, [allItems, unlockedIds, economy.completedMatchLevelIds, xp, tokens, level, bars, day, streak, duplicates, equipped, persist]);

  if (!loaded) return null;

  if (gameMode === 'match') {
    return (
      <View style={[s.root, { paddingTop: insets.top }]}>
        <StatusBar style="light" />
        <MatchThreeLevel levelIndex={currentMapIndex} playerXp={xp} coins={economy.coins} onSpendCoins={spendMatchCoins} onExit={() => { setMenuOpen(true); setGameMode('story'); }} onComplete={completeMatchLevel} />
      </View>
    );
  }

  if (gameMode === 'studio') {
    return (
      <View style={[s.root, { paddingTop: insets.top }]}>
        <StatusBar style="dark" />
        <StudioScreen
          economy={economy}
          onBack={() => { setMenuOpen(true); setGameMode('story'); }}
          onPlayMatch={() => setGameMode('match')}
          onCraft={craftStudioRecipe}
          onCampaign={runStudioCampaign}
        />
      </View>
    );
  }

  if (gameMode === 'settings') {
    return (
      <View style={[s.root, { paddingTop: insets.top }]}>
        <StatusBar style="dark" />
        <CottonClubSettings onBack={() => setGameMode('launch')} />
      </View>
    );
  }

  if (gameMode === 'avatar') {
    return (
      <View style={[s.root, { paddingTop: insets.top }]}>
        <StatusBar style="light" />
        <AvatarWallpaperPlayScreen
          economy={economy}
          tokens={tokens}
          level={level}
          activeDoll={activeDoll}
          onBack={() => setGameMode('launch')}
          onContracts={() => setGameMode('story')}
          onPlayMatch={() => setGameMode('match')}
          onOpenStudio={() => setGameMode('studio')}
        />
      </View>
    );
  }

  if (gameMode === 'launch') {
    return (
      <View style={[s.root, { paddingTop: insets.top }]}>
        <StatusBar style="light" />
        <CottonClubLaunch onPlay={() => setGameMode('avatar')} onSettings={() => setGameMode('settings')} />
      </View>
    );
  }

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />

      <CottonClubHome
        day={day}
        level={level}
        tokens={tokens}
        economy={economy}
        currentMapIndex={currentMapIndex}
        onPlayMap={() => setGameMode('match')}
        onOpenStudio={() => setGameMode('studio')}
        onOpenCloset={() => setMenuOpen(true)}
      />

      {/* Menu */}
      <MenuSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        allItems={allItems}
        customCollections={customCollections}
        onAddCollection={addCollection}
        unlockedIds={unlockedIds}
        equipped={equipped}
        savedFits={savedFits}
        dolls={dolls}
        activeDoll={activeDoll}
        onSaveDoll={saveDoll}
        onSelectDoll={setActiveDollId}
        onRemoveDoll={removeDoll}
        onCycleDollLocation={cycleDollLocation}
        onEquip={equip}
        onClearSlot={clearSlot}
        onClearAll={clearAll}
        onSaveFit={saveFit}
        onApplySavedFit={applySavedFit}
        onRandomizeFit={randomizeFit}
        onUsePastShoot={usePastShoot}
        onFillMusePhotos={fillMusePhotos}
        onRegenerateMusePhoto={generateMusePhoto}
        musePhotoLoadingIds={musePhotoLoadingIds}
        musePhotoFillLoading={musePhotoFillLoading}
        onSetDollProfilePhoto={setProfileCropPhoto}
        duplicates={duplicates}
        level={level}
        streak={streak}
        bars={bars}
        gen={gen}
        onRegenerate={gen.regenerate}
        generationQuality={generationQuality}
        onGenerationQualityChange={setGenerationQuality}
        onPlayMatch={() => { setMenuOpen(false); setGameMode('match'); }}
        onOpenStudio={() => { setMenuOpen(false); setGameMode('studio'); }}
        economy={economy}
        onShowRetailPilotGift={() => setRetailPilotGiftVisible(true)}
      />

      <GiftDropModal
        visible={retailPilotGiftVisible}
        items={retailPilotItems}
        onOpen={openRetailPilotGift}
        onLater={() => setRetailPilotGiftVisible(false)}
      />

      <WheelUnlockModal
        prize={wheelPrize}
        onClose={() => {
          setWheelPrize(null);
          setMenuOpen(true);
        }}
      />

      <SetUnlockModal
        collection={setCelebration}
        items={setCelebration ? allItems.filter(item => setCelebration.itemIds.includes(item.id)) : []}
        onClose={() => {
          setSetCelebration(null);
          setMenuOpen(true);
        }}
      />

      <PhotoRevealModal
        photo={gen.pending}
        loading={gen.loading}
        error={gen.error}
        dollName={activeDoll.name}
        onSave={gen.savePending}
        onMakeProfilePhoto={setProfileCropPhoto}
        onClose={gen.closePending}
        onRerun={gen.regenerate}
      />
      <ProfileCropModal
        photo={profileCropPhoto}
        dollName={activeDoll.name}
        onClose={() => setProfileCropPhoto(null)}
        onSave={setDollProfilePhotoCrop}
      />
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.black }}>
      <SafeAreaProvider>
        <AppContent />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  classicHeader: { padding: 14, gap: 10, backgroundColor: '#FFF7FB', borderBottomWidth: 1, borderColor: '#FF9AC2' },
  classicBrandRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  classicEyebrow: { color: '#C74580', fontSize: 10, fontWeight: '900', letterSpacing: 1, textTransform: 'uppercase' },
  classicTitle: { color: '#9B2F66', fontSize: 28, fontWeight: '900' },
  classicWallet: { color: '#8D3162', fontSize: 12, fontWeight: '800' },
  classicNav: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  classicNavButton: { flexGrow: 1, minHeight: 42, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: '#FF9AC2', borderRadius: 9, backgroundColor: '#FFF7FB' },
  classicNavActive: { backgroundColor: '#F2C84B', borderColor: '#F2C84B' },
  classicButtonText: { color: '#63213F', fontSize: 12, fontWeight: '900' },
  classicSmall: { color: '#9A5277', fontSize: 12, lineHeight: 18 },
  classicLane: { flex: 1, minWidth: 140, padding: 10, borderRadius: 9, borderWidth: 1, borderColor: '#FFD6E8', gap: 3 },
  classicCategories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  classicStudio: { padding: 18, gap: 16, maxWidth: 1200, width: '100%', alignSelf: 'center', paddingBottom: 40 },
  classicMaterial: { padding: 12, borderRadius: 10, backgroundColor: '#FFE8F2', minWidth: 130, flexGrow: 1 },
  classicSearch: { padding: 14, backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#FF9AC2', color: '#63213F' },
  classicRecipe: { flexGrow: 1, flexBasis: 240, maxWidth: 380, padding: 14, gap: 10, borderWidth: 1, borderColor: '#FFD6E8', borderRadius: 12, backgroundColor: '#FFFFFF' },
  classicRecipeTitle: { fontSize: 17, fontWeight: '800', color: '#8D3162' },
  classicRecipeFallback: { height: 120, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFF0F7', borderRadius: 8, gap: 8 },
  classicResult: { padding: 14, borderWidth: 1, borderColor: '#FFD6E8', borderRadius: 10, backgroundColor: '#FFFFFF', gap: 6 },
  root: {
    flex: 1,
    backgroundColor: '#FFF7FB',
  },

  // Cotton Club home
  launchRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  launchFrame: {
    width: '100%',
    maxWidth: 390,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#FFD45C',
    backgroundColor: 'rgba(24,12,8,0.88)',
    padding: 22,
    alignItems: 'center',
  },
  launchLogoMark: {
    width: 86,
    height: 86,
    borderRadius: 43,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF9F0',
    borderWidth: 3,
    borderColor: '#FFD45C',
  },
  launchLogoCC: {
    color: '#7B4A22',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 1,
  },
  launchBrand: {
    color: '#FFF9F0',
    fontSize: 38,
    lineHeight: 42,
    fontWeight: '900',
    marginTop: 14,
  },
  launchTagline: {
    color: '#FFD45C',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginTop: 4,
  },
  launchLightRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 18,
  },
  launchBulb: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,249,240,0.22)',
  },
  launchBulbOn: {
    backgroundColor: '#FF5BC8',
  },
  launchPrimaryBtn: {
    width: '100%',
    borderRadius: 8,
    backgroundColor: '#FFD45C',
    alignItems: 'center',
    paddingVertical: 14,
    borderWidth: 2,
    borderColor: '#FFF9F0',
  },
  launchPrimaryTxt: {
    color: '#2B160C',
    fontSize: 15,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  launchSecondaryBtn: {
    width: '100%',
    borderRadius: 8,
    alignItems: 'center',
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,249,240,0.45)',
    marginTop: 10,
  },
  launchSecondaryTxt: {
    color: '#FFF9F0',
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  settingsPanel: {
    width: '100%',
    maxWidth: 390,
    borderRadius: 8,
    backgroundColor: '#FFF9F0',
    padding: 20,
    gap: 12,
  },
  settingsTitle: {
    color: '#2B160C',
    fontSize: 28,
    fontWeight: '900',
  },
  settingsCopy: {
    color: '#7B4A22',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  homeRoot: {
    flex: 1,
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  homeShell: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(58,74,79,0.22)',
    backgroundColor: 'rgba(255,255,255,0.9)',
    overflow: 'hidden',
    padding: 12,
    gap: 12,
  },
  homeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  homeEyebrow: {
    color: '#2F7A64',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 4,
    textTransform: 'uppercase',
  },
  homeTitle: {
    color: '#27373A',
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '900',
    marginTop: 3,
  },
  homeStats: {
    alignItems: 'flex-end',
    gap: 4,
  },
  homeStat: {
    color: '#49666A',
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  mapZone: {
    flex: 2,
    minHeight: 0,
    gap: 12,
  },
  currentMapCard: {
    flex: 1,
    minHeight: 360,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(43,22,12,0.9)',
    overflow: 'hidden',
    backgroundColor: '#2B160C',
  },
  currentMapCardImage: {
    borderRadius: 6,
  },
  currentMapShade: {
    flex: 1,
    padding: 12,
    justifyContent: 'flex-end',
  },
  currentMapCopy: {
    gap: 6,
    zIndex: 2,
  },
  mapKicker: {
    color: '#FFD45C',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  currentMapTitle: {
    color: '#FFF9F0',
    fontSize: 30,
    lineHeight: 34,
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowRadius: 8,
  },
  currentMapSub: {
    color: '#FFE8BA',
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '900',
  },
  currentMapDesc: {
    color: 'rgba(255,249,240,0.92)',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '800',
    maxWidth: 290,
  },
  contractProgressTrack: {
    width: '100%',
    height: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,249,240,0.62)',
    backgroundColor: 'rgba(17,10,6,0.55)',
    overflow: 'hidden',
    marginTop: 4,
  },
  contractProgressFill: {
    height: '100%',
    borderRadius: 8,
    backgroundColor: '#FFD45C',
  },
  contractProgressTxt: {
    color: '#FFF9F0',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  homeMaterialRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  homeMaterialPill: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,249,240,0.42)',
    backgroundColor: 'rgba(255,249,240,0.9)',
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  homeMaterialTxt: {
    color: '#27373A',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  homeActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 4,
  },
  playMapBtn: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    backgroundColor: '#FFD45C',
    borderBottomWidth: 4,
    borderBottomColor: '#A56B36',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  playMapTxt: {
    color: '#2B160C',
    fontSize: 14,
    fontWeight: '900',
  },
  studioMapBtn: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    backgroundColor: 'rgba(255,249,240,0.9)',
    borderWidth: 2,
    borderColor: '#FFF9F0',
    borderBottomWidth: 4,
    borderBottomColor: '#4F78A5',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  studioMapTxt: {
    color: '#2B160C',
    fontSize: 14,
    fontWeight: '900',
  },
  currentMapArtBadge: {
    position: 'absolute',
    right: 10,
    top: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,249,240,0.7)',
    backgroundColor: 'rgba(43,22,12,0.72)',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  currentMapArtBadgeTxt: {
    color: '#FFF9F0',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  titleStudioFrame: {
    flex: 1,
    minHeight: 200,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#27373A',
    backgroundColor: '#EAF7F1',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'flex-end',
  },
  titleSpotlight: {
    position: 'absolute',
    left: 20,
    right: 20,
    top: 18,
    height: 150,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.62)',
  },
  titleRack: {
    position: 'absolute',
    left: 18,
    right: 18,
    top: 22,
    height: 132,
  },
  titleHangerBar: {
    position: 'absolute',
    left: 4,
    right: 4,
    top: 12,
    height: 5,
    borderRadius: 4,
    backgroundColor: '#27373A',
  },
  titleGarment: {
    position: 'absolute',
    top: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#27373A',
  },
  titleGarmentJacket: {
    left: 8,
    width: 70,
    height: 96,
    backgroundColor: '#8AB6D6',
  },
  titleGarmentDress: {
    left: '39%',
    width: 72,
    height: 104,
    backgroundColor: '#F7D75E',
    transform: [{ skewX: '-4deg' }],
  },
  titleGarmentDenim: {
    right: 8,
    width: 68,
    height: 92,
    backgroundColor: '#6F8F72',
  },
  titleGarmentCollar: {
    alignSelf: 'center',
    width: 26,
    height: 20,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#27373A',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    backgroundColor: '#FBFFF9',
  },
  titleGarmentSleeveLeft: {
    position: 'absolute',
    left: -12,
    top: 18,
    width: 20,
    height: 52,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#27373A',
    backgroundColor: '#8AB6D6',
  },
  titleGarmentSleeveRight: {
    position: 'absolute',
    right: -12,
    top: 18,
    width: 20,
    height: 52,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#27373A',
    backgroundColor: '#8AB6D6',
  },
  titleDressShine: {
    position: 'absolute',
    right: 14,
    top: 12,
    width: 10,
    height: 72,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.48)',
  },
  titleDenimPocket: {
    position: 'absolute',
    left: 14,
    bottom: 14,
    width: 28,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#27373A',
  },
  titleBoard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    margin: 12,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(39,55,58,0.24)',
    backgroundColor: 'rgba(251,255,249,0.88)',
  },
  titleBoardTile: {
    width: '30%',
    aspectRatio: 1,
    borderRadius: 8,
    backgroundColor: '#F8B6C8',
    borderWidth: 2,
    borderColor: '#27373A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBoardTileGold: {
    backgroundColor: '#F7D75E',
  },
  titleBoardTileGreen: {
    backgroundColor: '#BFEBD6',
  },
  titleBoardTileTxt: {
    color: '#27373A',
    fontSize: 12,
    fontWeight: '900',
  },
  titleBadge: {
    position: 'absolute',
    left: 10,
    top: 10,
    minWidth: 70,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#27373A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  titleBadgeTxt: {
    color: '#FFF9FC',
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  mapRail: {
    gap: 10,
    paddingRight: 12,
  },
  mapTile: {
    width: 126,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(39,55,58,0.18)',
    backgroundColor: '#FBFFF9',
    overflow: 'hidden',
  },
  mapTileCurrent: {
    borderColor: '#27373A',
    borderWidth: 2,
  },
  mapTileLocked: {
    opacity: 0.48,
  },
  mapTileArtWrap: {
    height: 112,
    backgroundColor: '#EAF7F1',
    position: 'relative',
  },
  mapTileArtWrapAlt: {
    backgroundColor: '#FFF3C9',
  },
  mapMiniStage: {
    flex: 1,
    padding: 10,
    justifyContent: 'flex-end',
  },
  mapMiniLight: {
    position: 'absolute',
    top: 8,
    left: 18,
    right: 18,
    height: 54,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.62)',
  },
  mapMiniRack: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: 26,
    height: 4,
    borderRadius: 4,
    backgroundColor: '#27373A',
  },
  mapMiniCard: {
    width: 46,
    height: 58,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#27373A',
    backgroundColor: '#8AB6D6',
  },
  mapMiniCardGold: {
    backgroundColor: '#F7D75E',
  },
  mapMiniCardBack: {
    position: 'absolute',
    right: 18,
    bottom: 14,
    width: 38,
    height: 48,
    backgroundColor: '#F8B6C8',
  },
  mapTileShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(43,18,33,0.58)',
  },
  mapTileNum: {
    position: 'absolute',
    left: 7,
    top: 7,
    minWidth: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: '#27373A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  mapTileNumTxt: {
    color: '#FFF9FC',
    fontSize: 13,
    fontWeight: '900',
  },
  mapTileTitle: {
    color: '#27373A',
    fontSize: 12,
    fontWeight: '900',
    marginHorizontal: 8,
    marginTop: 8,
  },
  mapTileState: {
    color: '#2F7A64',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginHorizontal: 8,
    marginTop: 2,
    marginBottom: 8,
  },
  contractRail: {
    gap: 10,
    paddingRight: 12,
  },
  contractTile: {
    width: 126,
    height: 158,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#2B160C',
    overflow: 'hidden',
    backgroundColor: '#2B160C',
  },
  contractTileLocked: {
    opacity: 0.62,
  },
  contractTileImage: {
    borderRadius: 6,
  },
  contractTileShade: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 9,
  },
  contractTileStatus: {
    alignSelf: 'flex-start',
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,212,92,0.92)',
    color: '#2B160C',
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
    paddingHorizontal: 7,
    paddingVertical: 4,
    marginBottom: 6,
  },
  contractTileTitle: {
    color: '#FFF9F0',
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '900',
  },
  contractTileSub: {
    color: 'rgba(255,249,240,0.78)',
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '800',
    marginTop: 1,
  },
  homeActions: {
    flex: 1,
    minHeight: 136,
    justifyContent: 'center',
  },
  closetHomeBtn: {
    borderRadius: 8,
    backgroundColor: '#FBFFF9',
    borderWidth: 2,
    borderColor: '#27373A',
    borderBottomWidth: 5,
    borderBottomColor: '#2F7A64',
    paddingHorizontal: 18,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 4,
  },
  closetHomeKicker: {
    color: '#2F7A64',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  closetHomeTxt: {
    color: '#27373A',
    fontSize: 24,
    fontWeight: '900',
  },

  // Studio economy
  studioRoot: {
    flex: 1,
  },
  studioScroll: {
    padding: 12,
    gap: 12,
    paddingBottom: 22,
  },
  referenceStudioWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  referenceStudioImage: {
    position: 'relative',
  },
  referenceStudioImageStyle: {
    borderRadius: 8,
    resizeMode: 'cover',
  },
  referenceBackHotspot: {
    position: 'absolute',
    left: '5%',
    top: '4%',
    width: '18%',
    height: '6%',
  },
  referenceCraftHotspot: {
    position: 'absolute',
    left: '53%',
    top: '60%',
    width: '19%',
    height: '5%',
  },
  referenceCampaignHotspot: {
    position: 'absolute',
    left: '74%',
    top: '60%',
    width: '20%',
    height: '5%',
  },
  referenceMatchHotspot: {
    position: 'absolute',
    left: '8%',
    bottom: '3%',
    width: '84%',
    height: '7%',
  },
  referenceHomeNavHotspot: {
    position: 'absolute',
    left: '3%',
    bottom: '1%',
    width: '16%',
    height: '7%',
  },
  referenceMatchNavHotspot: {
    position: 'absolute',
    left: '20%',
    bottom: '1%',
    width: '17%',
    height: '7%',
  },
  referenceStudioNavHotspot: {
    position: 'absolute',
    left: '39%',
    bottom: '1%',
    width: '22%',
    height: '7%',
  },
  referenceStatePill: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    borderRadius: 8,
    backgroundColor: 'rgba(43,22,12,0.72)',
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  referenceStateTxt: {
    color: '#FFF9F0',
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  avatarWallpaperRoot: {
    flex: 1,
    backgroundColor: '#244D73',
  },
  liveStudioBackgroundImage: {
    opacity: 1,
  },
  liveStudioBackdropShade: {
    flex: 1,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  denimSafeTexture: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.32,
  },
  denimSafeThread: {
    position: 'absolute',
    left: -24,
    right: -24,
    height: 1,
    backgroundColor: 'rgba(196,220,235,0.34)',
    transform: [{ rotate: '-8deg' }],
  },
  cottonHud: {
    minHeight: 90,
    paddingTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cottonHudPortrait: {
    width: 58,
    height: 64,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#C88440',
    backgroundColor: '#17100D',
    shadowColor: '#FFD45C',
    shadowOpacity: 0.34,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  cottonHudPortraitImage: {
    width: '100%',
    height: '100%',
    borderRadius: 6,
  },
  cottonHudPortraitFallback: {
    flex: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cottonHudLevelBadge: {
    position: 'absolute',
    right: -8,
    bottom: -7,
    minWidth: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FFD45C',
    backgroundColor: '#2B160C',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-12deg' }],
  },
  cottonHudLevelTxt: {
    color: '#FFF9F0',
    fontSize: 13,
    lineHeight: 15,
    fontWeight: '900',
    textAlign: 'center',
  },
  cottonHudPillRail: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
  },
  cottonHudPill: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    height: 45,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#4B3024',
    backgroundColor: 'rgba(17,13,11,0.94)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 3,
    paddingRight: 3,
    shadowColor: '#000000',
    shadowOpacity: 0.46,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 4 },
  },
  cottonHudIconWell: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    backgroundColor: '#362018',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cottonHudIconText: {
    fontSize: 8,
    lineHeight: 10,
    fontWeight: '900',
  },
  cottonHudValue: {
    flex: 1,
    color: '#FFF4D7',
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '900',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.72)',
    textShadowRadius: 4,
  },
  cottonHudPlus: {
    color: '#92C94B',
    fontSize: 19,
    lineHeight: 21,
    fontWeight: '900',
    marginLeft: 1,
  },
  cottonHudMenuBtn: {
    width: 34,
    height: 45,
    flexShrink: 0,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#4B3024',
    backgroundColor: 'rgba(17,13,11,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveStudioMainStage: {
    flex: 1,
    position: 'relative',
    paddingHorizontal: 10,
    paddingTop: 39,
  },
  liveStudioProfileBtn: {
    position: 'absolute',
    left: 14,
    top: 2,
    zIndex: 18,
    width: 38,
    height: 34,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(255,212,92,0.72)',
    backgroundColor: 'rgba(18,12,9,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.34,
    shadowRadius: 8,
  },
  liveStudioProfileImage: {
    width: '100%',
    height: '100%',
    borderRadius: 6,
  },
  liveStudioProfileFallback: {
    width: '100%',
    height: '100%',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveStudioProfileLevelBadge: {
    position: 'absolute',
    right: -8,
    bottom: -8,
    minWidth: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#FFD45C',
    backgroundColor: '#2B160C',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-10deg' }],
  },
  liveStudioProfileLevelTxt: {
    color: '#FFF9F0',
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '900',
  },
  liveStudioModeSwitch: {
    position: 'absolute',
    left: 78,
    right: 53,
    top: 2,
    height: 31,
    zIndex: 14,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(255,212,92,0.42)',
    backgroundColor: 'rgba(17,13,11,0.82)',
    flexDirection: 'row',
    padding: 3,
    gap: 3,
  },
  liveStudioCameraBtn: {
    position: 'absolute',
    right: 14,
    top: 2,
    zIndex: 18,
    width: 34,
    height: 31,
    borderRadius: 8,
    backgroundColor: '#FFD45C',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(43,22,12,0.82)',
  },
  liveStudioModeBtn: {
    flex: 1,
    minWidth: 0,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveStudioModeBtnActive: {
    backgroundColor: '#FFD45C',
  },
  liveStudioModeTxt: {
    color: '#E5B47A',
    fontSize: 9,
    lineHeight: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  liveStudioModeTxtActive: {
    color: '#2B160C',
  },
  liveStudioCategoryRail: {
    position: 'absolute',
    left: 7,
    top: 39,
    bottom: 6,
    zIndex: 10,
    width: 54,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#3B261D',
    backgroundColor: 'rgba(18,12,9,0.88)',
    overflow: 'hidden',
  },
  liveStudioCategoryBtn: {
    flex: 1,
    minHeight: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(229,180,122,0.16)',
  },
  liveStudioCategoryBtnActive: {
    backgroundColor: 'rgba(195,132,64,0.54)',
    borderWidth: 2,
    borderColor: '#FFD45C',
    shadowColor: '#FFD45C',
    shadowOpacity: 0.45,
    shadowRadius: 10,
  },
  liveStudioCategoryTxt: {
    color: '#E5B47A',
    fontSize: 7,
    lineHeight: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  liveStudioCategoryTxtActive: {
    color: '#FFF2BE',
  },
  liveStudioStageCopy: {
    flex: 1,
    justifyContent: 'space-between',
    paddingLeft: 0,
    paddingBottom: 6,
  },
  liveStudioStageKicker: {
    color: '#FFD45C',
    fontSize: 12,
    lineHeight: 14,
    fontWeight: '900',
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowRadius: 8,
  },
  liveStudioStageTitle: {
    color: '#FFF9F0',
    fontSize: 28,
    lineHeight: 31,
    fontWeight: '900',
    maxWidth: 230,
    marginTop: 4,
    textShadowColor: 'rgba(0,0,0,0.78)',
    textShadowRadius: 12,
  },
  liveStudioBodyRow: {
    flex: 1,
    minHeight: 0,
    flexDirection: 'row',
    gap: 0,
    paddingBottom: 8,
  },
  liveAvatarStageCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: 8,
    backgroundColor: 'rgba(17,13,11,0.18)',
    overflow: 'visible',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
  liveAvatarStageCardCamera: {
    flex: 1,
  },
  liveAvatarRig: {
    position: 'absolute',
    left: '-26%',
    right: '-18%',
    top: '-8%',
    bottom: '-8%',
  },
  liveAvatarImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  liveAvatarGarmentLayer: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    zIndex: 3,
    shadowColor: '#000',
    shadowOpacity: 0.26,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
  },
  liveAvatarRigOverlay: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    zIndex: 4,
  },
  liveAvatarHairIdle: {
    position: 'absolute',
    left: '38%',
    top: '13%',
    width: '24%',
    height: '31%',
    borderRadius: 999,
    borderRightWidth: 2,
    borderColor: 'rgba(255,244,215,0.18)',
    opacity: 0.42,
    zIndex: 2,
  },
  liveAvatarEyeRig: {
    position: 'absolute',
    left: '44.5%',
    top: '20.8%',
    width: '9.8%',
    height: '2.8%',
    zIndex: 4,
  },
  liveAvatarEyeGlint: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 5,
    height: 3,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.72)',
    shadowColor: '#FFF9F0',
    shadowOpacity: 0.5,
    shadowRadius: 3,
  },
  liveAvatarEyeGlintRight: {
    left: '58%',
  },
  liveAvatarBlinkLayer: {
    position: 'absolute',
    left: '43.4%',
    top: '20%',
    width: '12%',
    height: '4%',
    zIndex: 7,
  },
  liveAvatarBlinkLid: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 14,
    height: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(139,92,66,0.96)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(62,35,25,0.76)',
  },
  liveAvatarBlinkLidRight: {
    left: '52%',
  },
  liveAvatarMouthIdle: {
    position: 'absolute',
    left: '47%',
    top: '25.1%',
    width: '4%',
    height: '1.2%',
    borderRadius: 999,
    backgroundColor: 'rgba(132,56,62,0.55)',
    zIndex: 4,
  },
  liveStudioCameraTools: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 44,
    zIndex: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  liveStudioCameraToolBtn: {
    width: 46,
    height: 42,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(255,212,92,0.72)',
    backgroundColor: 'rgba(17,13,11,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveResourceDock: {
    position: 'absolute',
    left: 8,
    top: 76,
    zIndex: 24,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(255,212,92,0.72)',
    backgroundColor: 'rgba(18,12,9,0.96)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.32,
    shadowRadius: 9,
  },
  liveResourceDockOpen: {
    backgroundColor: 'rgba(18,12,9,0.95)',
  },
  liveResourceToggle: {
    width: 38,
    minHeight: 112,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,212,92,0.18)',
  },
  liveResourceList: {
    width: 106,
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 7,
    justifyContent: 'center',
  },
  liveResourceRow: {
    height: 25,
    borderRadius: 7,
    backgroundColor: 'rgba(255,244,215,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,212,92,0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 7,
  },
  liveResourceValue: {
    flex: 1,
    minWidth: 0,
    color: '#FFF4D7',
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '900',
  },
  liveAvatarShade: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    paddingTop: 9,
    paddingRight: 9,
    paddingBottom: 9,
    paddingLeft: 72,
  },
  liveAvatarName: {
    color: '#FFF4D7',
    fontSize: 16,
    lineHeight: 19,
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.72)',
    textShadowRadius: 6,
  },
  liveAvatarOutfit: {
    color: '#FFD45C',
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginTop: 2,
  },
  liveStudioSelectionPanel: {
    flex: 0.98,
    minWidth: 0,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingTop: 76,
    position: 'relative',
    zIndex: 12,
  },
  liveStudioEquippedRail: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginBottom: 7,
  },
  liveStudioEquippedChip: {
    maxWidth: '48%',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,212,92,0.44)',
    backgroundColor: 'rgba(17,13,11,0.78)',
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  liveStudioEquippedSlot: {
    color: '#FFD45C',
    fontSize: 7,
    lineHeight: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  liveStudioEquippedName: {
    color: '#FFF4D7',
    fontSize: 9,
    lineHeight: 11,
    fontWeight: '900',
  },
  liveStudioCategoryReadout: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(255,212,92,0.72)',
    backgroundColor: 'rgba(18,12,9,0.9)',
    paddingHorizontal: 13,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 10,
  },
  liveStudioCategoryReadoutTitle: {
    color: '#FFF4D7',
    fontSize: 16,
    lineHeight: 19,
    fontWeight: '900',
  },
  liveStudioCategoryReadoutSub: {
    color: '#E5B47A',
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginTop: 2,
  },
  liveSelectedRecipePanel: {
    position: 'absolute',
    right: 66,
    top: '43%',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#C88440',
    backgroundColor: 'rgba(255,239,248,0.96)',
    paddingHorizontal: 9,
    paddingTop: 9,
    paddingBottom: 10,
    alignItems: 'center',
    width: 154,
    shadowColor: '#000',
    shadowOpacity: 0.34,
    shadowRadius: 12,
  },
  liveSelectedRecipeKicker: {
    color: '#FFD45C',
    fontSize: 9,
    lineHeight: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  liveSelectedRecipeName: {
    color: '#7A2852',
    fontSize: 17,
    lineHeight: 20,
    fontWeight: '900',
    marginTop: 8,
    textAlign: 'center',
  },
  liveStudioRecipePreviewStack: {
    flex: 1,
    minWidth: 0,
    maxHeight: 132,
  },
  liveStudioRecipePreviewContent: {
    gap: 12,
    paddingRight: 12,
    paddingVertical: 3,
  },
  liveStudioRecipePreviewCard: {
    width: 178,
    height: 124,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(255,232,244,0.72)',
    backgroundColor: 'rgba(18,12,9,0.92)',
    flexDirection: 'column',
    alignItems: 'center',
    overflow: 'hidden',
  },
  liveStudioRecipePreviewCardOwned: {
    borderColor: 'rgba(255,236,246,0.82)',
    backgroundColor: 'rgba(18,12,9,0.92)',
  },
  liveStudioRecipePreviewCardSelected: {
    borderColor: '#FFD45C',
    shadowColor: '#FF5CA8',
    shadowOpacity: 0.58,
    shadowRadius: 12,
  },
  liveStudioRecipePreviewCardDark: {
    borderColor: '#FFD45C',
    shadowColor: '#FFD45C',
    shadowOpacity: 0.22,
    shadowRadius: 8,
  },
  liveStudioRecipePreviewCardGradient: {
    flex: 1,
    minHeight: 160,
    width: '100%',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 9,
    paddingVertical: 9,
    gap: 7,
  },
  liveStudioRecipePreviewCardInner: {
    width: '100%',
    height: 124,
    alignItems: 'center',
    backgroundColor: 'rgba(18,12,9,0.92)',
  },
  liveStudioBottomClosetShelf: {
    height: 138,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'stretch',
    paddingLeft: 2,
    paddingRight: 2,
    zIndex: 15,
  },
  liveStudioBottomCategoryDock: {
    width: 66,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(255,212,92,0.62)',
    backgroundColor: 'rgba(18,12,9,0.92)',
    position: 'relative',
    overflow: 'visible',
  },
  liveStudioBottomCategoryDockOpen: {
    width: 148,
  },
  liveStudioMakeoverBadge: {
    position: 'absolute',
    left: 9,
    top: -42,
    zIndex: 4,
    width: 44,
    height: 34,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(255,212,92,0.72)',
    backgroundColor: 'rgba(18,12,9,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.34,
    shadowRadius: 8,
  },
  liveStudioMakeoverBadgeActive: {
    backgroundColor: '#FFD45C',
    shadowColor: '#FFD45C',
    shadowOpacity: 0.5,
  },
  liveStudioModelBadge: {
    position: 'absolute',
    left: 60,
    top: -42,
    zIndex: 4,
    height: 34,
    maxWidth: 170,
    justifyContent: 'center',
    paddingRight: 6,
  },
  liveStudioFilterToggle: {
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,212,92,0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(43,22,12,0.3)',
  },
  liveStudioFilterToggleActive: {
    backgroundColor: '#FFF2BE',
  },
  liveStudioFilterToggleTxt: {
    color: '#2B160C',
    fontSize: 9,
    lineHeight: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  liveStudioFilterToggleTxtActive: {
    color: '#7A3C14',
  },
  liveStudioCategoryToggle: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    gap: 3,
    backgroundColor: 'rgba(195,132,64,0.46)',
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  liveStudioCategoryToggleCollapsed: {
    flex: 1,
  },
  liveStudioCategoryToggleTxt: {
    color: '#FFF2BE',
    fontSize: 8,
    lineHeight: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  liveStudioBottomFilterDrawer: {
    flex: 1,
    minHeight: 0,
    backgroundColor: 'rgba(18,12,9,0.92)',
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    overflow: 'hidden',
  },
  liveStudioLayerModeRow: {
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,212,92,0.14)',
  },
  liveStudioLayerModeBtn: {
    flex: 1,
    height: 24,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(229,180,122,0.34)',
    backgroundColor: 'rgba(255,244,215,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveStudioLayerModeBtnActive: {
    borderColor: '#FFD45C',
    backgroundColor: '#FFD45C',
  },
  liveStudioLayerModeTxt: {
    color: '#E5B47A',
    fontSize: 8,
    lineHeight: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  liveStudioLayerModeTxtActive: {
    color: '#2B160C',
  },
  liveStudioBottomCategoryList: {
    flex: 1,
  },
  liveStudioBottomCategoryBtn: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(229,180,122,0.13)',
  },
  liveStudioBottomCategoryBtnActive: {
    backgroundColor: '#FFD45C',
  },
  liveStudioBottomCategoryTxt: {
    color: '#E5B47A',
    fontSize: 8,
    lineHeight: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  liveStudioBottomCategoryTxtActive: {
    color: '#2B160C',
  },
  liveGeneratedTileHero: {
    width: 134,
    height: 78,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveGeneratedTileHeroDark: {
    borderColor: 'rgba(255,212,92,0.75)',
  },
  liveGeneratedTileHeroImage: {
    width: '92%',
    height: '92%',
  },
  liveGeneratedTileBadge: {
    position: 'absolute',
    left: 8,
    top: 8,
    minWidth: 36,
    height: 31,
    borderRadius: 8,
    backgroundColor: '#FF58A8',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
    shadowColor: '#7A2852',
    shadowOpacity: 0.3,
    shadowRadius: 7,
  },
  liveGeneratedTileBadgeTxt: {
    color: '#7A2852',
    fontSize: 18,
    lineHeight: 21,
    fontWeight: '900',
  },
  liveGeneratedTileActions: {
    position: 'absolute',
    right: 7,
    top: 7,
    gap: 7,
  },
  liveGeneratedTileActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.78)',
    backgroundColor: 'rgba(122,40,82,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveGeneratedPickerImageFrame: {
    width: '100%',
    height: '100%',
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveGeneratedPickerImageFrameDark: {
    borderColor: 'rgba(255,212,92,0.74)',
  },
  liveGeneratedPickerImage: {
    width: '100%',
    height: '100%',
  },
  liveGeneratedPickerBadge: {
    position: 'absolute',
    left: 6,
    top: 6,
    minWidth: 30,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#FF58A8',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  liveGeneratedPickerBadgeTxt: {
    color: '#7A2852',
    fontSize: 14,
    lineHeight: 16,
    fontWeight: '900',
  },
  liveGeneratedPickerActions: {
    position: 'absolute',
    right: 6,
    top: 6,
    gap: 6,
  },
  liveGeneratedPickerActionBtn: {
    width: 25,
    height: 25,
    borderRadius: 8,
    borderWidth: 1.3,
    borderColor: 'rgba(255,255,255,0.78)',
    backgroundColor: 'rgba(122,40,82,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveGeneratedPickerTitleBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 25,
    backgroundColor: 'rgba(47,24,10,0.91)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,194,78,0.44)',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  liveGeneratedPickerTitleTxt: {
    color: '#FFE8A6',
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '900',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowRadius: 3,
  },
  liveStudioRecipeIcon: {
    width: 104,
    height: 86,
    borderRadius: 8,
    backgroundColor: 'rgba(255,249,240,0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.7)',
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 5,
  },
  liveStudioRecipeIconDark: {
    backgroundColor: '#FFF9F0',
    borderWidth: 1,
    borderColor: 'rgba(255,212,92,0.72)',
    shadowColor: '#FFD45C',
    shadowOpacity: 0.4,
    shadowRadius: 5,
  },
  liveStudioRecipeCopy: {
    width: '100%',
    minHeight: 45,
    minWidth: 0,
    alignItems: 'center',
  },
  liveStudioRecipeTitleRow: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    width: '100%',
  },
  liveStudioRecipeRarityPill: {
    maxWidth: 76,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: 'rgba(255,249,240,0.34)',
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  liveStudioRecipeRarityTxt: {
    fontSize: 7,
    lineHeight: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  liveStudioMaterialStripes: {
    width: '100%',
    height: 8,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    flexDirection: 'row',
  },
  liveStudioMaterialStripe: {
    flex: 1,
  },
  liveStudioRecipeName: {
    color: '#2B160C',
    fontSize: 12,
    lineHeight: 14,
    fontWeight: '900',
    textAlign: 'center',
    marginTop: 5,
  },
  liveStudioRecipeNameDark: {
    color: '#1C120E',
  },
  liveStudioRecipeMeta: {
    color: '#8A5B2E',
    fontSize: 8,
    lineHeight: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginTop: 3,
    textAlign: 'center',
  },
  liveStudioRecipeMetaDark: {
    color: '#6E4A23',
  },
  productArt: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productArtLarge: {
    width: 98,
    height: 98,
    borderRadius: 8,
    backgroundColor: 'rgba(255,244,215,0.08)',
    marginBottom: 8,
  },
  productArtDark: {
    backgroundColor: '#FFF9F0',
    borderWidth: 1,
    borderColor: 'rgba(255,212,92,0.72)',
    shadowColor: '#FFD45C',
    shadowOpacity: 0.45,
    shadowRadius: 8,
  },
  productArtImage: {
    width: '100%',
    height: '100%',
  },
  productDress: {
    width: 18,
    height: 23,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#2B160C',
    backgroundColor: '#FFF4D7',
    overflow: 'hidden',
  },
  productDressLarge: {
    width: 42,
    height: 56,
    borderWidth: 2,
  },
  productCowSpot: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: '#1F1712',
  },
  productCowSpotOne: {
    width: '32%',
    height: '24%',
    left: '12%',
    top: '20%',
  },
  productCowSpotTwo: {
    width: '38%',
    height: '26%',
    right: '10%',
    top: '42%',
  },
  productCowSpotThree: {
    width: '28%',
    height: '22%',
    left: '24%',
    bottom: '9%',
  },
  productJacket: {
    width: 23,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#203E66',
    backgroundColor: '#4F78A5',
  },
  productJacketLarge: {
    width: 48,
    height: 54,
    borderWidth: 2,
  },
  productJacketOpening: {
    position: 'absolute',
    left: '42%',
    top: 3,
    bottom: 3,
    width: 3,
    borderRadius: 3,
    backgroundColor: '#FFF4D7',
  },
  productJacketStud: {
    position: 'absolute',
    right: 5,
    top: 6,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#FFD45C',
  },
  productBootRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  productBoot: {
    width: 9,
    height: 23,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#4B3024',
    backgroundColor: '#A56B36',
    transform: [{ rotate: '-5deg' }],
  },
  productBootLarge: {
    width: 20,
    height: 52,
    borderWidth: 2,
  },
  productShorts: {
    width: 24,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#203E66',
    backgroundColor: '#4F78A5',
    flexDirection: 'row',
    overflow: 'hidden',
  },
  productShortsLarge: {
    width: 52,
    height: 38,
    borderWidth: 2,
  },
  productShortsLeg: {
    flex: 1,
    borderRightWidth: 1,
    borderRightColor: '#203E66',
  },
  productShortsLegRight: {
    borderRightWidth: 0,
  },
  productHat: {
    width: 25,
    height: 18,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  productHatLarge: {
    width: 58,
    height: 42,
  },
  productHatCrown: {
    width: '56%',
    height: '64%',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#4B3024',
    backgroundColor: '#D8A85C',
  },
  productHatBrim: {
    position: 'absolute',
    bottom: 1,
    width: '100%',
    height: '28%',
    borderRadius: 999,
    backgroundColor: '#A56B36',
  },
  productBag: {
    width: 22,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#2B160C',
    backgroundColor: '#FFF4D7',
  },
  productBagLarge: {
    width: 50,
    height: 48,
    borderWidth: 2,
  },
  productBagHandle: {
    position: 'absolute',
    left: '24%',
    right: '24%',
    top: -5,
    height: 13,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: '#2B160C',
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
  },
  productTop: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#802419',
    backgroundColor: '#C8434A',
    overflow: 'hidden',
  },
  productTopLarge: {
    width: 48,
    height: 50,
    borderWidth: 2,
  },
  productPlaidLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '40%',
    height: 3,
    backgroundColor: 'rgba(255,244,215,0.72)',
  },
  productPlaidLineAlt: {
    top: 0,
    bottom: 0,
    left: '45%',
    right: undefined,
    width: 3,
    height: '100%',
  },
  liveStudioBottomNav: {
    minHeight: 78,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#3B261D',
    backgroundColor: 'rgba(18,12,9,0.94)',
    flexDirection: 'row',
    alignItems: 'stretch',
    overflow: 'hidden',
  },
  liveStudioNavBtn: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRightWidth: 1,
    borderRightColor: 'rgba(229,180,122,0.14)',
  },
  liveStudioNavBtnActive: {
    borderWidth: 2,
    borderColor: '#C88440',
    backgroundColor: 'rgba(126,73,25,0.42)',
  },
  liveStudioNavTxt: {
    color: '#C99462',
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  liveStudioNavTxtActive: {
    color: '#FFD45C',
  },
  avatarWallpaperScroll: {
    padding: 12,
    paddingBottom: 26,
    gap: 12,
  },
  templateTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  templateBackBtn: {
    borderRadius: 8,
    backgroundColor: '#2B160C',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  templateBackTxt: {
    color: '#FFF9F0',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  templateCurrencyPill: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(43,22,12,0.18)',
    backgroundColor: 'rgba(255,249,240,0.88)',
    paddingHorizontal: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  templateCurrencyTxt: {
    color: '#2B160C',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  templateStageCard: {
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#2B160C',
    backgroundColor: '#FFF9F0',
    overflow: 'hidden',
  },
  templateScene: {
    minHeight: 430,
    backgroundColor: '#D8A85C',
    position: 'relative',
    overflow: 'hidden',
  },
  templateSun: {
    position: 'absolute',
    right: 26,
    top: 28,
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255,212,92,0.62)',
  },
  templateWindow: {
    position: 'absolute',
    left: 86,
    right: 18,
    top: 34,
    height: 164,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#2B160C',
    overflow: 'hidden',
    backgroundColor: '#4F78A5',
  },
  templateWindowSky: {
    flex: 1,
    backgroundColor: '#6F9CC0',
  },
  templateGrass: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 70,
    backgroundColor: 'rgba(61,92,45,0.6)',
  },
  templateGrassBlade: {
    position: 'absolute',
    bottom: -6,
    width: 5,
    borderRadius: 5,
    backgroundColor: '#E8C983',
  },
  categoryRail: {
    position: 'absolute',
    left: 12,
    top: 22,
    gap: 8,
  },
  categoryIcon: {
    width: 46,
    height: 46,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#2B160C',
    backgroundColor: 'rgba(255,249,240,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryIconTxt: {
    color: '#2B160C',
    fontSize: 16,
    fontWeight: '900',
  },
  avatarPlatform: {
    position: 'absolute',
    left: 78,
    top: 112,
    width: 158,
    height: 288,
    alignItems: 'center',
  },
  avatarShadow: {
    position: 'absolute',
    bottom: 0,
    width: 112,
    height: 18,
    borderRadius: 999,
    backgroundColor: 'rgba(43,22,12,0.22)',
  },
  avatarHead: {
    position: 'absolute',
    top: 0,
    width: 54,
    height: 58,
    borderRadius: 24,
    backgroundColor: '#DCA57E',
    borderWidth: 2,
    borderColor: '#2B160C',
    overflow: 'hidden',
  },
  avatarHair: {
    position: 'absolute',
    left: -8,
    right: -8,
    top: -8,
    height: 30,
    borderRadius: 20,
    backgroundColor: '#2B160C',
  },
  avatarGlasses: {
    position: 'absolute',
    top: 25,
    width: 45,
    height: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#2B160C',
    backgroundColor: 'rgba(168,215,255,0.62)',
  },
  avatarNeck: {
    position: 'absolute',
    top: 52,
    width: 18,
    height: 18,
    backgroundColor: '#DCA57E',
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: '#2B160C',
  },
  avatarBody: {
    position: 'absolute',
    top: 66,
    width: 96,
    height: 130,
    alignItems: 'center',
  },
  avatarDress: {
    position: 'absolute',
    top: 24,
    width: 70,
    height: 106,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#2B160C',
    backgroundColor: '#FFF9F0',
    overflow: 'hidden',
  },
  cowBlobOne: {
    position: 'absolute',
    left: 8,
    top: 10,
    width: 24,
    height: 17,
    borderRadius: 999,
    backgroundColor: '#1F1712',
    transform: [{ rotate: '-18deg' }],
  },
  cowBlobTwo: {
    position: 'absolute',
    right: 8,
    top: 46,
    width: 27,
    height: 20,
    borderRadius: 999,
    backgroundColor: '#1F1712',
    transform: [{ rotate: '22deg' }],
  },
  cowBlobThree: {
    position: 'absolute',
    left: 14,
    bottom: 12,
    width: 20,
    height: 16,
    borderRadius: 999,
    backgroundColor: '#1F1712',
  },
  avatarVest: {
    position: 'absolute',
    top: 12,
    width: 76,
    height: 58,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#203E66',
    borderBottomWidth: 0,
    backgroundColor: 'rgba(79,120,165,0.72)',
  },
  avatarBandana: {
    position: 'absolute',
    top: 4,
    width: 36,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#802419',
    backgroundColor: '#D95545',
    transform: [{ rotate: '45deg' }],
  },
  avatarArmLeft: {
    position: 'absolute',
    left: -10,
    top: 28,
    width: 16,
    height: 86,
    borderRadius: 10,
    backgroundColor: '#DCA57E',
    borderWidth: 2,
    borderColor: '#2B160C',
    transform: [{ rotate: '9deg' }],
  },
  avatarArmRight: {
    position: 'absolute',
    right: -10,
    top: 28,
    width: 16,
    height: 86,
    borderRadius: 10,
    backgroundColor: '#DCA57E',
    borderWidth: 2,
    borderColor: '#2B160C',
    transform: [{ rotate: '-9deg' }],
  },
  avatarLegLeft: {
    position: 'absolute',
    top: 192,
    left: 55,
    width: 17,
    height: 58,
    borderRadius: 9,
    backgroundColor: '#DCA57E',
    borderWidth: 2,
    borderColor: '#2B160C',
  },
  avatarLegRight: {
    position: 'absolute',
    top: 192,
    right: 55,
    width: 17,
    height: 58,
    borderRadius: 9,
    backgroundColor: '#DCA57E',
    borderWidth: 2,
    borderColor: '#2B160C',
  },
  avatarBootLeft: {
    position: 'absolute',
    bottom: 18,
    left: 44,
    width: 32,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#7B4A22',
    borderWidth: 2,
    borderColor: '#2B160C',
  },
  avatarBootRight: {
    position: 'absolute',
    bottom: 18,
    right: 44,
    width: 32,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#7B4A22',
    borderWidth: 2,
    borderColor: '#2B160C',
  },
  templateFormulaPanel: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(43,22,12,0.22)',
    backgroundColor: 'rgba(255,249,240,0.9)',
    padding: 10,
  },
  templateFormulaTitle: {
    color: '#2B160C',
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  templateFormulaTxt: {
    color: '#6B4B32',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  templateProgressTrack: {
    height: 7,
    borderRadius: 5,
    backgroundColor: 'rgba(43,22,12,0.16)',
    marginTop: 8,
    overflow: 'hidden',
  },
  templateProgressFill: {
    height: 7,
    borderRadius: 5,
    backgroundColor: '#D95545',
  },
  templateItemPanel: {
    padding: 12,
    gap: 7,
    backgroundColor: '#FFF9F0',
  },
  templateEyebrow: {
    color: '#4F78A5',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  templateItemTitle: {
    color: '#2B160C',
    fontSize: 26,
    lineHeight: 30,
    fontWeight: '900',
  },
  templateRarity: {
    color: '#7B4A22',
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  templateMaterialLine: {
    color: '#2F7A64',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  templateItemFlavor: {
    color: '#5E4A3C',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800',
  },
  templateActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  templateCraftBtn: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: '#2B160C',
    alignItems: 'center',
    paddingVertical: 13,
  },
  templateCraftTxt: {
    color: '#FFF9F0',
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  templateCampaignBtn: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#2B160C',
    backgroundColor: '#FFD45C',
    alignItems: 'center',
    paddingVertical: 11,
  },
  templateCampaignTxt: {
    color: '#2B160C',
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  avatarStudioBtn: {
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#2B160C',
    backgroundColor: '#FFF9F0',
    alignItems: 'center',
    paddingVertical: 11,
  },
  avatarStudioTxt: {
    color: '#2B160C',
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  swatchRail: {
    gap: 8,
    paddingRight: 10,
  },
  swatchCard: {
    width: 78,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(43,22,12,0.18)',
    backgroundColor: 'rgba(255,249,240,0.9)',
    padding: 8,
    alignItems: 'center',
  },
  swatchSquare: {
    width: 42,
    height: 42,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#2B160C',
  },
  swatchName: {
    color: '#2B160C',
    fontSize: 10,
    fontWeight: '900',
    marginTop: 5,
  },
  swatchCount: {
    color: '#7B4A22',
    fontSize: 11,
    fontWeight: '900',
  },
  studioHeader: {
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#27373A',
    backgroundColor: '#FBFFF9',
    padding: 12,
    gap: 12,
  },
  studioBackBtn: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    backgroundColor: '#27373A',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  studioBackTxt: {
    color: '#FFF9FC',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  studioHeaderCopy: {
    gap: 4,
  },
  studioEyebrow: {
    color: '#2F7A64',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  studioTitle: {
    color: '#27373A',
    fontSize: 30,
    lineHeight: 34,
    fontWeight: '900',
  },
  studioSub: {
    color: '#5E7476',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  studioStatsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  studioStatCard: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(39,55,58,0.2)',
    backgroundColor: '#FFFFFF',
    padding: 10,
  },
  studioStatLabel: {
    color: '#2F7A64',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  studioStatValue: {
    color: '#27373A',
    fontSize: 22,
    fontWeight: '900',
  },
  materialGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  materialChip: {
    width: '48%',
    minHeight: 60,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(39,55,58,0.18)',
    backgroundColor: '#FFFFFF',
    padding: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  materialDot: {
    width: 14,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(39,55,58,0.25)',
  },
  materialCopy: {
    flex: 1,
  },
  materialName: {
    color: '#27373A',
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '900',
  },
  materialCount: {
    color: '#5E7476',
    fontSize: 11,
    fontWeight: '800',
  },
  recipeList: {
    gap: 10,
  },
  recipeCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(39,55,58,0.2)',
    backgroundColor: '#FBFFF9',
    padding: 12,
    gap: 8,
  },
  recipeCardCrafted: {
    borderColor: '#2F7A64',
    backgroundColor: '#F1FFF8',
  },
  recipeCardSelected: {
    borderWidth: 2,
    borderColor: '#2B160C',
    backgroundColor: '#FFF9F0',
  },
  recipeTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  recipeStage: {
    color: '#D86BA7',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  recipeTitle: {
    color: '#27373A',
    fontSize: 20,
    lineHeight: 23,
    fontWeight: '900',
  },
  recipeTier: {
    color: '#27373A',
    fontSize: 13,
    fontWeight: '900',
  },
  recipeTierPill: {
    alignItems: 'flex-end',
    gap: 2,
  },
  recipeOdds: {
    color: '#7B4A22',
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  recipeVibe: {
    color: '#49666A',
    fontSize: 12,
    fontWeight: '800',
  },
  recipeCost: {
    color: '#5E7476',
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  recipeActions: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  craftBtn: {
    borderRadius: 8,
    backgroundColor: '#27373A',
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  craftBtnLocked: {
    opacity: 0.45,
  },
  craftBtnTxt: {
    color: '#FFF9FC',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  campaignBtn: {
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#27373A',
    backgroundColor: '#FFD45C',
    paddingHorizontal: 15,
    paddingVertical: 8,
  },
  campaignBtnLocked: {
    opacity: 0.45,
  },
  campaignBtnTxt: {
    color: '#27373A',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  studioMatchBtn: {
    borderRadius: 8,
    backgroundColor: '#2F7A64',
    alignItems: 'center',
    paddingVertical: 14,
  },
  studioMatchTxt: {
    color: '#FFF9FC',
    fontSize: 14,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  campaignLogCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(39,55,58,0.2)',
    backgroundColor: '#FFFFFF',
    padding: 12,
    gap: 6,
  },
  campaignLogTitle: {
    color: '#27373A',
    fontSize: 16,
    fontWeight: '900',
  },
  campaignNote: {
    color: '#5E7476',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '800',
  },

  // Weighted wheel pull
  wheelOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  wheelBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(43,22,12,0.72)',
  },
  wheelCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#FFD45C',
    backgroundColor: '#FFF9F0',
    padding: 16,
    alignItems: 'center',
    gap: 10,
    shadowColor: '#FFD45C',
    shadowOpacity: 0.55,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 14 },
    elevation: 14,
  },
  wheelEyebrow: {
    color: '#4F78A5',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  wheelFrame: {
    width: 170,
    height: 178,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  wheelPointer: {
    width: 0,
    height: 0,
    borderLeftWidth: 12,
    borderRightWidth: 12,
    borderTopWidth: 22,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#2B160C',
    zIndex: 2,
    marginBottom: -6,
  },
  wheelDisc: {
    width: 148,
    height: 148,
    borderRadius: 74,
    borderWidth: 5,
    borderColor: '#2B160C',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFD45C',
  },
  wheelSlice: {
    position: 'absolute',
    width: 74,
    height: 148,
    left: 74,
    top: 0,
    transformOrigin: 'left center' as any,
    opacity: 0.92,
  },
  wheelCenter: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 3,
    borderColor: '#2B160C',
    backgroundColor: '#FFF9F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelCenterTxt: {
    color: '#2B160C',
    fontSize: 16,
    fontWeight: '900',
  },
  wheelTitle: {
    color: '#2B160C',
    fontSize: 26,
    lineHeight: 30,
    fontWeight: '900',
    textAlign: 'center',
  },
  wheelSub: {
    color: '#7B4A22',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  wheelFlavor: {
    color: '#5E4A3C',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  wheelClaimBtn: {
    width: '100%',
    borderRadius: 8,
    backgroundColor: '#2B160C',
    borderBottomWidth: 5,
    borderBottomColor: '#A56B36',
    alignItems: 'center',
    paddingVertical: 14,
  },
  wheelClaimTxt: {
    color: '#FFF9F0',
    fontSize: 14,
    fontWeight: '900',
    textTransform: 'uppercase',
  },

  // Meta bar
  metaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  metaTxt: {
    color: C.pale,
    fontSize: 11,
    fontWeight: '900',
  },
  metaBrand: {
    color: C.gold,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  xpPill: {
    flex: 1,
    height: 4,
    borderRadius: 4,
    backgroundColor: '#2E2124',
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    backgroundColor: C.rose,
    borderRadius: 4,
  },
  menuBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchBtn: {
    height: 34,
    borderRadius: 8,
    backgroundColor: C.gold,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchBtnText: {
    color: C.black,
    fontSize: 11,
    fontWeight: '900',
  },

  // Stat HUD
  statHud: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 6,
  },
  statItem: {
    flex: 1,
    gap: 3,
    backgroundColor: 'rgba(14,11,12,0.55)',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 5,
  },
  statTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  statIcon: {
    fontSize: 11,
  },
  statLabel: {
    flex: 1,
    color: C.pale,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  statNum: {
    color: C.white,
    fontSize: 11,
    fontWeight: '900',
  },
  statTrack: {
    height: 5,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.10)',
    overflow: 'hidden',
  },
  statFill: {
    height: '100%',
    borderRadius: 5,
  },
  statDelta: {
    position: 'absolute',
    top: -4,
    right: 4,
    fontSize: 11,
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },

  // Card
  cardArea: {
    flex: 1,
    alignSelf: 'flex-start',
    marginLeft: 12,
    marginBottom: 8,
  },
  card: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: C.line,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.55,
    shadowRadius: 24,
    elevation: 12,
  },
  cardBg: {
    flex: 1,
  },
  cardBgImg: {
    borderRadius: 16,
  },
  cardGradient: {
    flex: 1,
    justifyContent: 'space-between',
  },
  borderLeft: {
    position: 'absolute',
    top: 0, left: 0, bottom: 0,
    width: 5,
    backgroundColor: C.rose,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
  },
  borderRight: {
    position: 'absolute',
    top: 0, right: 0, bottom: 0,
    width: 5,
    backgroundColor: C.gold,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
  },

  // Choice hints
  hintLeft: {
    position: 'absolute',
    left: 18,
    top: '28%',
    maxWidth: '42%',
    gap: 4,
  },
  hintRight: {
    position: 'absolute',
    right: 18,
    top: '28%',
    maxWidth: '42%',
    gap: 4,
    alignItems: 'flex-end',
  },
  hintArrowL: {
    color: C.blush,
    fontSize: 24,
    fontWeight: '900',
  },
  hintArrowR: {
    color: C.gold,
    fontSize: 24,
    fontWeight: '900',
  },
  hintLabel: {
    color: C.white,
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 26,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  hintLabelRight: {
    textAlign: 'right',
  },
  hintDetail: {
    color: C.pale,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  hintDetailRight: {
    textAlign: 'right',
  },

  // Character portrait (non-Lucy cards)
  charPortrait: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 8,
  },
  charIcon: {
    fontSize: 72,
    marginBottom: 4,
  },
  charName: {
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  charRole: {
    color: C.pale,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    opacity: 0.85,
  },

  // Card bottom
  cardBottom: {
    padding: 18,
    gap: 10,
    alignSelf: 'stretch',
    maxWidth: '100%',
    overflow: 'hidden',
  },
  cardPills: {
    flexDirection: 'row',
    gap: 8,
  },
  pill: {
    color: C.white,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'capitalize',
    backgroundColor: 'rgba(14,11,12,0.68)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  cardPrompt: {
    color: C.white,
    width: '100%',
    flexShrink: 1,
    fontSize: 23,
    lineHeight: 29,
    fontWeight: '900',
  },
  cardResult: {
    color: C.pale,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '700',
  },
  swipeHint: {
    color: C.muted,
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 1,
  },

  // Loot strip
  lootWrap: {
    paddingHorizontal: 12,
  },
  lootStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.panel,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    padding: 12,
  },
  lootInfo: {
    flex: 1,
    gap: 2,
  },
  lootTokens: {
    color: C.muted,
    fontSize: 10,
    fontWeight: '800',
  },
  lootName: {
    color: C.white,
    fontSize: 15,
    fontWeight: '900',
  },
  lootRarity: {
    fontSize: 10,
    fontWeight: '900',
  },
  spinBtn: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    backgroundColor: C.gold,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 68,
    justifyContent: 'center',
  },
  spinBtnText: {
    color: C.black,
    fontSize: 13,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.82,
  },

  // Menu overlay
  menuOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'stretch',
  },
  menuBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(43,18,33,0.28)',
  },
  menuBackdropVelvet: {
    backgroundColor: 'rgba(23,5,13,0.62)',
  },
  menuSheet: {
    backgroundColor: C.panel,
    height: '100%',
    maxWidth: '100%',
    alignSelf: 'stretch',
    borderWidth: 0,
    borderColor: '#FF7FB0',
    overflow: 'hidden',
    elevation: 24,
    shadowColor: C.black,
    shadowOpacity: 0.24,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -4 },
  },
  menuSheetVelvet: {
    backgroundColor: '#120315',
    borderColor: '#8E6A3E',
    shadowColor: '#070108',
    shadowOpacity: 0.62,
  },
  velvetCurtainOverlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    opacity: 0.82,
  },
  velvetCurtainFold: {
    flex: 1,
    borderRightWidth: 1,
    borderRightColor: 'rgba(246,215,176,0.05)',
  },
  velvetCurtainFoldDark: {
    backgroundColor: 'rgba(20,2,26,0.92)',
  },
  velvetCurtainFoldLight: {
    backgroundColor: 'rgba(54,7,62,0.78)',
  },
  menuHeader: {
    flexDirection: 'column',
    alignItems: 'stretch',
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  menuHeaderCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
    paddingBottom: 10,
  },
  menuHeaderVelvet: {
    backgroundColor: 'rgba(18,3,21,0.94)',
    borderBottomColor: 'rgba(173,124,67,0.54)',
  },
  menuTopIconRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  menuTopSpacer: {
    flex: 1,
  },
  menuIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIconBtnVelvet: {
    borderColor: 'rgba(180,135,67,0.62)',
    backgroundColor: 'rgba(40,5,50,0.72)',
  },
  menuIconBtnOn: {
    backgroundColor: '#FFF8D8',
    borderColor: C.gold,
  },
  menuGiftBtn: {
    width: 42,
    height: 42,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: C.gold,
    backgroundColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.gold,
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
  },
  menuGiftBtnVelvet: {
    borderColor: '#F6D7B0',
    backgroundColor: '#D6A554',
  },
  menuGiftDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FF4F9A',
    borderWidth: 2,
    borderColor: C.white,
  },
  menuMuseBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: C.gold,
    backgroundColor: '#FFE3EF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  menuMuseBadgeVelvet: {
    borderColor: '#D9B070',
    backgroundColor: 'rgba(40,5,50,0.72)',
  },
  hamburgerPanel: {
    width: '100%',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    padding: 8,
    gap: 6,
  },
  hamburgerPanelVelvet: {
    borderColor: 'rgba(180,135,67,0.62)',
    backgroundColor: 'rgba(28,4,36,0.96)',
  },
  hamburgerItem: {
    minHeight: 38,
    borderRadius: 8,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  hamburgerItemOn: {
    backgroundColor: C.gold,
  },
  hamburgerItemTxt: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  hamburgerItemTxtOn: {
    color: C.black,
  },
  hamburgerDanger: {
    backgroundColor: '#FFF0F7',
  },
  hamburgerDangerTxt: {
    color: '#FF4F92',
  },
  menuCompactTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  menuCompactActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    maxWidth: 370,
    alignSelf: 'stretch',
    minHeight: 34,
  },
  menuTabs: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    gap: 6,
  },
  menuTabsCompact: {
    flex: 0,
    width: '100%',
    maxWidth: 370,
    alignSelf: 'stretch',
    minWidth: 0,
    minHeight: 36,
    flexDirection: 'row',
    gap: 6,
  },
  menuTab: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
  },
  menuTabCompact: {
    flex: 1,
    minWidth: 0,
    minHeight: 34,
    paddingHorizontal: 2,
    justifyContent: 'center',
  },
  menuTabVelvet: {
    borderColor: 'rgba(173,124,67,0.5)',
    backgroundColor: 'rgba(40,5,50,0.72)',
  },
  menuTabOn: {
    backgroundColor: C.gold,
    borderColor: C.gold,
  },
  menuTabOnVelvet: {
    backgroundColor: '#B48743',
    borderColor: '#F3D08A',
  },
  menuVelvetToggle: {
    flex: 0.52,
    minWidth: 52,
    minHeight: 34,
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: '#FFF0F7',
    borderColor: '#FFB2CF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuVelvetToggleCompact: {
    flex: 0,
    width: 58,
    paddingHorizontal: 3,
  },
  menuVelvetToggleWide: {
    flex: 1,
    minHeight: 32,
  },
  menuVelvetToggleOn: {
    backgroundColor: '#3B071F',
    borderColor: '#D39A58',
  },
  menuTabTxt: {
    color: C.pale,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  menuTabTxtVelvet: {
    color: '#E7B8BC',
  },
  menuTabTxtOn: {
    color: C.black,
  },
  menuTabTxtOnVelvet: {
    color: '#241018',
  },
  menuVelvetToggleTxt: {
    color: C.white,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  menuVelvetToggleTxtOn: {
    color: '#F3D08A',
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnCompact: {
    width: 28,
    height: 34,
  },
  clearAllBtn: {
    minHeight: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearAllBtnCompact: {
    paddingHorizontal: 7,
    minWidth: 54,
  },
  clearAllBtnTxt: {
    color: C.rose,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  menuBody: {
    flex: 1,
  },

  // RPG closet
  rpgPanel: {
    marginHorizontal: 14,
    marginBottom: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#FF7FB0',
    backgroundColor: '#FFF9FC',
    padding: 10,
    gap: 10,
  },
  rpgPanelVelvet: {
    borderStyle: 'solid',
    borderColor: 'rgba(180,135,67,0.82)',
    backgroundColor: 'rgba(18,3,21,0.86)',
    shadowColor: '#050006',
    shadowOpacity: 0.44,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  rpgWorkspace: {
    gap: 12,
  },
  rpgWorkspaceDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  rpgLeftPane: {
    alignItems: 'flex-start',
  },
  rpgPhotoTitleBar: {
    alignSelf: 'center',
    minHeight: 58,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFD6E8',
    backgroundColor: '#FFF9FC',
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rpgPhotoTitleBarVelvet: {
    borderColor: 'rgba(180,135,67,0.58)',
    backgroundColor: 'rgba(28,4,36,0.88)',
  },
  rpgPhotoTitleCopy: {
    flex: 1,
    minWidth: 0,
  },
  rpgPhotoIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpgPhotoIconBtnVelvet: {
    borderColor: 'rgba(180,135,67,0.62)',
    backgroundColor: 'rgba(40,5,50,0.72)',
  },
  rpgPhotoIconBtnOn: {
    backgroundColor: C.gold,
    borderColor: C.gold,
  },
  rpgModelPanel: {
    minWidth: 0,
    alignSelf: 'stretch',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFD6E8',
    backgroundColor: '#FFF0F7',
    padding: 12,
    gap: 8,
    overflow: 'hidden',
  },
  rpgModelPanelVelvet: {
    borderColor: 'rgba(180,135,67,0.62)',
    backgroundColor: 'rgba(28,4,36,0.86)',
  },
  rpgWorkbenchSlot: {
    marginTop: 4,
  },
  companionShootPanel: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    padding: 10,
    gap: 8,
    marginBottom: 8,
  },
  companionShootPanelVelvet: {
    borderColor: 'rgba(180,135,67,0.58)',
    backgroundColor: 'rgba(36,8,32,0.78)',
  },
  companionShootHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  companionShootKicker: {
    color: C.rose,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 1.1,
  },
  companionShootKickerVelvet: {
    color: '#D9B070',
  },
  companionShootTitle: {
    color: C.white,
    fontSize: 14,
    fontWeight: '900',
    marginTop: 2,
  },
  companionShootTitleVelvet: {
    color: '#FFF3E8',
  },
  companionShootCopy: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
  },
  companionShootCopyVelvet: {
    color: '#E3B5C8',
  },
  companionClearBtn: {
    minHeight: 30,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  companionClearTxt: {
    color: C.rose,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  companionMuseRail: {
    gap: 8,
    paddingRight: 8,
  },
  companionMuseChip: {
    width: 156,
    minHeight: 58,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFD6E8',
    backgroundColor: '#FFF0F7',
    padding: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  companionMuseChipOn: {
    borderColor: C.gold,
    backgroundColor: '#FFF8D8',
    borderWidth: 2,
  },
  companionMuseInitialWrap: {
    width: 42,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#F0E7FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  companionMuseInitial: {
    color: C.white,
    fontSize: 22,
    fontWeight: '900',
  },
  companionMuseCopy: {
    flex: 1,
    minWidth: 0,
  },
  companionMuseName: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
  },
  companionMuseNameOn: {
    color: C.black,
  },
  companionMuseMeta: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '800',
    marginTop: 2,
  },
  rpgCompactHeader: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rpgCompactMetaWrap: {
    flex: 1,
    minWidth: 0,
  },
  rpgCompactMeta: {
    color: '#8D3162',
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '800',
  },
  rpgCompactMetaVelvet: {
    color: '#E3B5C8',
  },
  rpgModelName: {
    color: '#B88419',
    fontSize: 31,
    lineHeight: 35,
    fontWeight: '900',
    textShadowColor: 'rgba(255,255,255,0.65)',
    textShadowRadius: 7,
    textShadowOffset: { width: 0, height: 1 },
  },
  rpgModelNameVelvet: {
    color: '#F3D08A',
    textShadowColor: 'rgba(243,208,138,0.25)',
  },
  rpgPersonality: {
    color: '#8D3162',
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '800',
  },
  rpgPersonalityVelvet: {
    color: '#F1C7CB',
  },
  rpgHeaderActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  rpgHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  rpgHeaderActions: {
    alignItems: 'flex-end',
    gap: 6,
    maxWidth: 150,
  },
  rpgSub: {
    color: C.pale,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },
  rpgSubVelvet: {
    color: '#D9A9AA',
  },
  rpgLevelBadge: {
    borderRadius: 8,
    backgroundColor: C.gold,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  rpgLevelBadgeVelvet: {
    backgroundColor: '#B48743',
  },
  rpgLevelTxt: {
    color: C.black,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  rpgLevelTxtVelvet: {
    color: '#140316',
  },
  rpgStage: {
    minHeight: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpgStageDesktop: {
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
  },
  rpgSlotRail: {
    gap: 8,
    paddingTop: 4,
    paddingRight: 12,
  },
  rpgSlot: {
    width: 96,
    minHeight: 124,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,127,176,0.42)',
    backgroundColor: '#FFF0F7',
    padding: 6,
    gap: 4,
  },
  rpgSlotOn: {
    borderColor: C.gold,
    backgroundColor: '#FFF8D8',
    borderWidth: 2,
  },
  rpgSlotThumbWrap: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FFE3EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpgSlotThumb: {
    width: '100%',
    height: '100%',
  },
  rpgSlotIcon: {
    fontSize: 30,
    lineHeight: 32,
  },
  rpgSlotIconEmpty: {
    opacity: 0.55,
  },
  rpgSlotMeta: {
    gap: 1,
  },
  rpgSlotName: {
    color: '#8D3162',
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  rpgSlotItem: {
    color: '#3A1A2A',
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '800',
  },
  rpgLucyWrap: {
    width: '94%',
    maxWidth: 620,
    alignSelf: 'center',
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FF9AC2',
    backgroundColor: '#FFE3EF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpgLucyWrapVelvet: {
    borderStyle: 'solid',
    borderColor: '#B48743',
    backgroundColor: '#16031B',
  },
  rpgPinchViewport: {
    width: '100%',
    height: '100%',
  },
  rpgImageTapLayer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpgScrollLockBtn: {
    position: 'absolute',
    left: 12,
    top: 12,
    minHeight: 30,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFF9FC',
    backgroundColor: 'rgba(141,49,98,0.82)',
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    zIndex: 6,
  },
  rpgScrollLockBtnOn: {
    backgroundColor: C.gold,
    borderColor: '#FFF3B8',
  },
  rpgScrollLockBtnVelvet: {
    borderColor: '#D9B070',
    backgroundColor: 'rgba(28,4,36,0.86)',
  },
  rpgScrollLockTxt: {
    color: '#FFF9FC',
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  rpgScrollLockTxtOn: {
    color: C.black,
  },
  rpgScrollLockTxtVelvet: {
    color: '#F6D7B0',
  },
  rpgFriendBtn: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    width: 46,
    height: 46,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FFF9FC',
    backgroundColor: 'rgba(141,49,98,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.black,
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    zIndex: 5,
  },
  rpgFriendBtnOn: {
    borderColor: C.gold,
    backgroundColor: 'rgba(255,248,216,0.96)',
  },
  rpgFriendBtnVelvet: {
    borderColor: '#D9B070',
    backgroundColor: 'rgba(28,4,36,0.9)',
  },
  rpgFriendInitial: {
    color: C.white,
    fontSize: 18,
    fontWeight: '900',
  },
  rpgFriendBadge: {
    position: 'absolute',
    right: -5,
    top: -5,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: C.gold,
    borderWidth: 1,
    borderColor: '#FFF9FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpgHalo: {
    position: 'absolute',
    width: 240,
    height: 330,
    borderRadius: 120,
    backgroundColor: 'rgba(255,91,155,0.12)',
  },
  rpgLucy: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
    borderRadius: 8,
  },
  rpgLucyGenerated: {
    resizeMode: 'contain',
    backgroundColor: '#FFE3EF',
  },
  rpgLucyGeneratedStage: {
    resizeMode: 'cover',
    backgroundColor: '#FFE3EF',
  },
  rpgSetProfileBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    minHeight: 30,
    borderRadius: 8,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(248,202,64,0.96)',
    borderWidth: 1,
    borderColor: '#FFF3B8',
  },
  rpgSetProfileTxt: {
    color: '#3A1A2A',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  rpgLaceTop: {
    position: 'absolute',
    top: 8,
    left: 18,
    right: 18,
    height: 5,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,249,252,0.92)',
  },
  rpgLaceBottom: {
    position: 'absolute',
    bottom: 8,
    left: 18,
    right: 18,
    height: 5,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,249,252,0.92)',
  },
  rpgTinyBow: {
    position: 'absolute',
    top: 11,
    right: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    transform: [{ rotate: '-10deg' }],
  },
  rpgTinyBowWing: {
    width: 11,
    height: 8,
    borderRadius: 8,
    backgroundColor: '#FF7FB0',
    borderWidth: 1,
    borderColor: '#FFF9FC',
  },
  rpgTinyBowKnot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D84B85',
    borderWidth: 1,
    borderColor: '#FFF9FC',
  },
  rpgZoomButton: {
    position: 'absolute',
    left: 10,
    top: 10,
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: 'rgba(255,249,252,0.94)',
    borderWidth: 1,
    borderColor: '#FFB2CF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpgZoomButtonVelvet: {
    backgroundColor: 'rgba(61,21,39,0.88)',
    borderColor: '#D9B070',
  },
  rpgLoupe: {
    position: 'absolute',
    right: 12,
    top: 58,
    width: 236,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: C.gold,
    backgroundColor: '#FFF9FC',
    padding: 6,
    gap: 5,
    shadowColor: C.black,
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
  },
  rpgLoupeLabel: {
    color: C.black,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  rpgLoupeWindow: {
    width: 220,
    height: 164,
    borderRadius: 8,
    backgroundColor: '#FFE3EF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpgLoupeImageLarge: {
    width: 360,
    height: 476,
    borderRadius: 8,
    resizeMode: 'cover',
    transform: [{ scale: 1.18 }],
  },
  rpgZoomChoice: {
    position: 'absolute',
    left: 10,
    top: 54,
    width: 92,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FF9AC2',
    backgroundColor: 'rgba(255,249,252,0.96)',
    padding: 5,
    gap: 4,
  },
  rpgZoomChoiceBtn: {
    minHeight: 28,
    borderRadius: 7,
    backgroundColor: '#FFE3EF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  rpgZoomChoiceTxt: {
    color: '#8D3162',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  rpgHoldPill: {
    position: 'absolute',
    right: 10,
    top: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(255,249,252,0.9)',
    borderWidth: 1,
    borderColor: '#FFB2CF',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  rpgHoldPillVelvet: {
    backgroundColor: 'rgba(36,16,24,0.86)',
    borderColor: '#D9B070',
  },
  rpgHoldPillTxt: {
    color: C.black,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  rpgHoldPillTxtVelvet: {
    color: '#FFF3E8',
  },
  rpgSideToggle: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    flexDirection: 'row',
    gap: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,249,252,0.9)',
    borderWidth: 1,
    borderColor: '#FFB2CF',
    padding: 4,
  },
  rpgSideToggleVelvet: {
    backgroundColor: 'rgba(36,16,24,0.88)',
    borderColor: '#D9B070',
  },
  rpgSideToggleBtn: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#FFF0F7',
  },
  rpgSideToggleBtnVelvet: {
    backgroundColor: '#3B1527',
  },
  rpgSideToggleBtnOn: {
    backgroundColor: C.gold,
  },
  rpgSideToggleBtnVelvetOn: {
    backgroundColor: '#D9B070',
  },
  rpgSideToggleTxt: {
    color: '#8D3162',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  rpgSideToggleTxtVelvet: {
    color: '#F1C7CB',
  },
  rpgSideToggleTxtOn: {
    color: C.black,
  },
  rpgSideToggleTxtVelvetOn: {
    color: '#241018',
  },
  rpgZoomHint: {
    position: 'absolute',
    right: 8,
    top: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255,249,252,0.9)',
    borderWidth: 1,
    borderColor: '#FFB2CF',
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rpgZoomHintTxt: {
    color: C.black,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  rpgPhotoBadge: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(224,187,82,0.9)',
    paddingVertical: 7,
    alignItems: 'center',
  },
  rpgPhotoBadgeTxt: {
    color: C.black,
    fontSize: 11,
    fontWeight: '900',
  },
  pastShootsToggle: {
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'center',
  },
  pastShootsToggleVelvet: {
    borderColor: 'rgba(180,135,67,0.58)',
    backgroundColor: 'rgba(18,3,21,0.9)',
  },
  pastShootsToggleTxt: {
    color: C.white,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  pastShootsToggleTxtVelvet: {
    color: '#FFF3E8',
  },
  rpgSelected: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,127,176,0.42)',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  rpgSelectedVelvet: {
    borderColor: 'rgba(201,146,88,0.56)',
    backgroundColor: '#351421',
  },
  rpgSelectedLabel: {
    color: C.muted,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  rpgSelectedName: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
    marginTop: 2,
  },
  rpgSelectedNameVelvet: {
    color: '#FFF3E8',
  },
  rpgSelectedBoost: {
    color: C.pale,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
  },
  rpgSelectedBoostVelvet: {
    color: '#D9A9AA',
  },
  photoshootBtn: {
    minWidth: 64,
    minHeight: 36,
    borderRadius: 8,
    backgroundColor: C.gold,
    paddingHorizontal: 9,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  photoshootBtnWide: {
    flex: 1,
    minHeight: 44,
  },
  photoshootBtnVelvet: {
    backgroundColor: '#D9B070',
    borderWidth: 1,
    borderColor: '#F6D7B0',
  },
  photoshootBtnOff: {
    opacity: 0.45,
  },
  photoshootBtnTxt: {
    color: C.black,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  photoshootBtnTxtVelvet: {
    color: '#241018',
  },

  // Scene / outfit workbench
  workbenchPanel: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    padding: 8,
  },
  workbenchPanelVelvet: {
    borderColor: 'rgba(180,135,67,0.55)',
    backgroundColor: 'rgba(18,3,21,0.72)',
  },
  workbenchShell: {
    flexDirection: 'column',
    gap: 10,
    alignItems: 'stretch',
  },
  workbenchTabs: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
  },
  workbenchTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 6,
  },
  workbenchTabOn: {
    borderColor: C.gold,
    backgroundColor: C.gold,
  },
  workbenchTabTxt: {
    color: C.white,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  workbenchTabTxtOn: {
    color: C.black,
  },
  workbenchContent: {
    flex: 1,
    gap: 10,
  },
  workbenchActionRow: {
    flexDirection: 'row',
    gap: 7,
    alignItems: 'stretch',
  },
  workbenchRandomFitBtn: {
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F0C84B',
    backgroundColor: '#FFF8D8',
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  workbenchRandomIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  workbenchMiniActionBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 8,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  workbenchMiniActionTxt: {
    color: C.white,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  workbenchClearActionBtn: {
    backgroundColor: C.rose,
    borderColor: C.rose,
  },
  workbenchClearActionTxt: {
    color: '#FFF9FC',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  workbenchRandomCopy: {
    flex: 1,
    minWidth: 0,
  },
  workbenchRandomTitle: {
    color: C.black,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  workbenchRandomSub: {
    color: C.white,
    fontSize: 10,
    fontWeight: '800',
    marginTop: 1,
  },
  workbenchPickerRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  workbenchSidePicker: {
    flex: 1,
    minWidth: 0,
    height: 184,
  },
  workbenchSideEmpty: {
    flex: 1,
    minWidth: 0,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 10,
    justifyContent: 'center',
  },
  layerNudge: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F0C84B',
    backgroundColor: '#FFF8D8',
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  layerNudgeTxt: {
    flex: 1,
    color: C.white,
    fontSize: 11,
    fontWeight: '900',
  },
  workbenchCategoryToggle: {
    width: 78,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 6,
    gap: 5,
  },
  workbenchCategoryToggleOn: {
    borderColor: C.gold,
    backgroundColor: '#FFF8D8',
  },
  workbenchCategoryToggleArt: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 8,
    backgroundColor: '#FFE3EF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  workbenchCategoryToggleTxt: {
    color: C.white,
    fontSize: 10,
    fontWeight: '900',
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  workbenchSlotRail: {
    gap: 8,
    paddingRight: 12,
  },
  workbenchSlotGrid: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: 8,
  },
  workbenchSlotStack: {
    gap: 8,
  },
  workbenchSlotRowBlock: {
    gap: 8,
  },
  workbenchInlineDrawer: {
    marginTop: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(180,135,67,0.42)',
  },
  workbenchMenuOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 126,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  workbenchMenuBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(43,18,33,0.42)',
  },
  workbenchMenuCard: {
    width: '100%',
    maxWidth: 390,
    maxHeight: '82%',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FF7FB0',
    backgroundColor: '#FFF9FC',
    padding: 12,
    gap: 12,
  },
  workbenchMenuTitle: {
    color: C.white,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '900',
  },
  workbenchMenuList: {
    gap: 8,
    paddingBottom: 4,
  },
  workbenchMenuItem: {
    minHeight: 64,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  workbenchMenuItemOn: {
    borderColor: C.gold,
    backgroundColor: '#FFF8D8',
  },
  workbenchMenuThumb: {
    width: 50,
    height: 50,
    borderRadius: 8,
    backgroundColor: '#FFE3EF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  workbenchMenuCopy: {
    flex: 1,
    minWidth: 0,
  },
  workbenchMenuName: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
  },
  workbenchMenuNameOn: {
    color: C.black,
  },
  workbenchMenuMeta: {
    color: C.pale,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 2,
  },
  workbenchSlotBtn: {
    flex: 0,
    width: 104,
    minWidth: 0,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFD6E8',
    backgroundColor: '#FFF0F7',
    padding: 7,
    gap: 6,
  },
  workbenchSlotBtnOn: {
    borderColor: C.gold,
    backgroundColor: '#FFF8D8',
    borderWidth: 2,
  },
  workbenchSlotThumb: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FFE3EF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  workbenchSlotImg: {
    width: '100%',
    height: '100%',
  },
  workbenchSlotEmpty: {
    fontSize: 24,
    opacity: 0.7,
  },
  slotCategoryArt: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  slotCategoryArtOn: {
    shadowColor: C.gold,
    shadowOpacity: 0.24,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  slotCategoryLace: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 8,
    opacity: 0.7,
  },
  slotCategoryDot: {
    position: 'absolute',
    fontSize: 8,
    fontWeight: '900',
    opacity: 0.58,
  },
  slotCategoryMedallion: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  workbenchSlotIconBubble: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 28,
    height: 28,
    marginLeft: -14,
    marginTop: -14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FFF9FC',
    backgroundColor: 'rgba(255,249,252,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  workbenchSlotIconBubbleFilled: {
    backgroundColor: 'rgba(242,200,75,0.88)',
  },
  workbenchSlotLabel: {
    color: C.white,
    fontSize: 10,
    fontWeight: '900',
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  workbenchSlotLabelOn: {
    color: '#6E4520',
  },
  workbenchHintPanel: {
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 12,
    gap: 4,
  },
  sceneMoodPanel: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFD6E8',
    backgroundColor: '#FFF0F7',
    padding: 10,
    gap: 10,
  },
  sceneMoodPanelVelvet: {
    borderColor: 'rgba(180,135,67,0.5)',
    backgroundColor: 'rgba(28,4,36,0.84)',
  },
  sceneMoodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sceneMoodTitle: {
    color: C.white,
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2,
  },
  sceneMoodTitleVelvet: {
    color: '#FFF3E8',
  },
  sceneBuilderMiniBtn: {
    minHeight: 34,
    borderRadius: 8,
    backgroundColor: C.gold,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sceneBuilderMiniTxt: {
    color: C.black,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  sceneMoodList: {
    gap: 13,
  },
  sceneMoodSection: {
    gap: 7,
  },
  sceneMoodSectionHeader: {
    gap: 2,
  },
  sceneMoodSectionTitle: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sceneMoodSectionSub: {
    color: C.muted,
    fontSize: 10,
    fontWeight: '800',
  },
  sceneMoodRail: {
    gap: 10,
    paddingRight: 12,
  },
  sceneMoodCard: {
    width: 210,
    minHeight: 204,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    padding: 8,
    gap: 8,
  },
  sceneMoodCardOn: {
    borderColor: C.gold,
    backgroundColor: '#FFF8D8',
  },
  sceneMoodThumb: {
    width: '100%',
    height: 104,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  sceneMoodSun: {
    position: 'absolute',
    right: 11,
    top: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    opacity: 0.88,
  },
  sceneMoodFrame: {
    position: 'absolute',
    left: 12,
    top: 22,
    width: 50,
    height: 44,
    borderWidth: 2,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  sceneMoodGround: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 18,
    opacity: 0.5,
  },
  sceneMoodCopy: {
    flex: 1,
    justifyContent: 'flex-start',
    gap: 4,
  },
  sceneMoodName: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
  },
  sceneMoodNameVelvet: {
    color: '#FFF3E8',
  },
  sceneMoodCue: {
    color: '#8D3162',
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
  },
  sceneMoodCueVelvet: {
    color: '#F1C7CB',
  },
  sceneMoodMeta: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  scenePoseRail: {
    gap: 9,
    paddingRight: 12,
  },
  scenePoseCard: {
    width: 142,
    minHeight: 124,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    padding: 9,
    gap: 6,
  },
  scenePoseCardOn: {
    borderColor: C.gold,
    backgroundColor: '#FFF8D8',
  },
  scenePoseIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scenePoseName: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
  },
  scenePoseNameOn: {
    color: C.black,
  },
  scenePoseCue: {
    color: C.pale,
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '800',
  },

  // Panty catalog selector
  catalogPanel: {
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#FF7FB0',
    backgroundColor: '#FFF9FC',
    padding: 10,
    gap: 10,
  },
  catalogPanelDrawer: {
    padding: 8,
    gap: 7,
  },
  catalogPanelVelvet: {
    borderStyle: 'solid',
    borderColor: 'rgba(180,135,67,0.72)',
    backgroundColor: 'rgba(18,3,21,0.86)',
  },
  catalogSidePanel: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFD6E8',
    backgroundColor: '#FFF9FC',
    padding: 6,
    overflow: 'hidden',
  },
  catalogSidePanelVelvet: {
    borderColor: 'rgba(180,135,67,0.58)',
    backgroundColor: 'rgba(18,3,21,0.82)',
  },
  catalogSideGrid: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: 7,
    paddingRight: 10,
  },
  catalogSideCard: {
    width: 116,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 6,
    gap: 4,
  },
  catalogSideArt: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 8,
    backgroundColor: '#FFE3EF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  catalogSideName: {
    color: C.white,
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '900',
    textAlign: 'center',
  },
  catalogSideEmpty: {
    marginTop: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 8,
  },
  catalogZoomBtnSide: {
    top: 5,
    right: 5,
    width: 24,
    height: 24,
    borderRadius: 8,
  },
  catalogFavBtnSide: {
    top: 33,
    right: 5,
    width: 24,
    height: 24,
    borderRadius: 8,
  },
  catalogHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  catalogHeaderGrid: {
    alignItems: 'center',
  },
  catalogEyebrow: {
    color: C.rose,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  catalogEyebrowVelvet: {
    color: '#E9C988',
  },
  catalogTitle: {
    color: C.white,
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2,
  },
  catalogTitleDrawer: {
    fontSize: 13,
    lineHeight: 16,
  },
  catalogTitleVelvet: {
    color: '#FFF3E8',
  },
  catalogCount: {
    color: C.gold,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginTop: 2,
  },
  catalogCountVelvet: {
    color: '#E9C988',
  },
  catalogHeaderActions: {
    alignItems: 'flex-end',
    gap: 7,
  },
  catalogFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  catalogFilterBtnOn: {
    backgroundColor: C.rose,
    borderColor: C.rose,
  },
  catalogFilterBtnTxt: {
    color: C.white,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  catalogFilterBtnTxtOn: {
    color: '#FFF9FC',
  },
  catalogFilterSummary: {
    minHeight: 30,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFD6E8',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 9,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  catalogFilterSummaryVelvet: {
    borderColor: 'rgba(201,146,88,0.42)',
    backgroundColor: '#351421',
  },
  catalogFilterSummaryTxt: {
    flex: 1,
    color: C.pale,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  catalogFilterSummaryTxtVelvet: {
    color: '#D9A9AA',
  },
  catalogInlineFilters: {
    gap: 7,
  },
  catalogPillRail: {
    gap: 7,
    paddingRight: 12,
  },
  catalogPill: {
    minHeight: 30,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 10,
    paddingVertical: 7,
    justifyContent: 'center',
  },
  catalogPillOn: {
    borderColor: C.gold,
    backgroundColor: C.gold,
  },
  catalogPillTxt: {
    color: C.white,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  catalogPillTxtOn: {
    color: C.black,
  },
  contextSwitchPanel: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    padding: 6,
    flexDirection: 'row',
    gap: 6,
  },
  contextSwitchPanelVelvet: {
    borderColor: 'rgba(180,135,67,0.6)',
    backgroundColor: 'rgba(18,3,21,0.78)',
  },
  contextSwitchBtn: {
    flex: 1,
    minHeight: 54,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFD6E8',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 8,
    paddingVertical: 8,
    justifyContent: 'center',
    gap: 2,
  },
  contextSwitchBtnVelvet: {
    borderColor: 'rgba(180,135,67,0.38)',
    backgroundColor: 'rgba(40,5,50,0.66)',
  },
  contextSwitchBtnOn: {
    backgroundColor: C.gold,
    borderColor: C.gold,
  },
  contextSwitchBtnVelvetOn: {
    backgroundColor: '#B48743',
    borderColor: '#F3D08A',
  },
  contextSwitchLabel: {
    color: '#8D3162',
    fontSize: 12,
    fontWeight: '900',
  },
  contextSwitchLabelVelvet: {
    color: '#F4C6DA',
  },
  contextSwitchLabelOn: {
    color: C.black,
  },
  contextSwitchLabelVelvetOn: {
    color: '#140316',
  },
  contextSwitchSub: {
    color: '#A65079',
    fontSize: 9,
    lineHeight: 12,
    fontWeight: '800',
  },
  contextSwitchSubVelvet: {
    color: '#C58BA7',
  },
  contextSwitchSubOn: {
    color: '#4D3512',
  },
  contextSwitchSubVelvetOn: {
    color: '#18041D',
  },
  contextNote: {
    color: '#A65079',
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
  },
  contextNoteVelvet: {
    color: '#D9A9AA',
  },
  velvetMasthead: {
    marginTop: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(180,135,67,0.66)',
    backgroundColor: 'rgba(28,4,36,0.86)',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  velvetMastheadCopy: {
    flex: 1,
    gap: 3,
  },
  velvetKicker: {
    color: '#E9C988',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  velvetTitle: {
    color: '#F9E3B0',
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '900',
  },
  velvetCopy: {
    color: '#D9A1B8',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '800',
  },
  velvetBagWrap: {
    width: 92,
    alignItems: 'center',
    gap: 4,
  },
  velvetBagHandle: {
    width: 42,
    height: 20,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderWidth: 3,
    borderBottomWidth: 0,
    borderColor: '#D9B070',
    marginBottom: -8,
    zIndex: 2,
  },
  velvetBagBody: {
    width: 70,
    height: 72,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#E9C988',
    backgroundColor: '#220329',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#12040A',
    shadowOpacity: 0.34,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  velvetBagSheen: {
    position: 'absolute',
    left: 10,
    top: -12,
    width: 18,
    height: 108,
    backgroundColor: 'rgba(255,243,232,0.14)',
    transform: [{ rotate: '18deg' }],
  },
  velvetBagRibbon: {
    position: 'absolute',
    top: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  velvetBagRibbonWing: {
    width: 16,
    height: 10,
    borderRadius: 8,
    backgroundColor: '#D9B070',
  },
  velvetBagRibbonKnot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFF3E8',
  },
  velvetBagInitials: {
    color: '#FFF3E8',
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 12,
  },
  velvetBagLabel: {
    color: '#E9C988',
    fontSize: 9,
    lineHeight: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  contextEmptyPanel: {
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    padding: 14,
    gap: 4,
  },
  catalogFilterClearTxt: {
    color: C.rose,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  hairReferencePanel: {
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#FFB2CF',
    backgroundColor: '#FFE3EF',
    padding: 8,
    gap: 7,
  },
  hairReferenceTitle: {
    color: C.rose,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  hairReferenceRail: {
    gap: 8,
    paddingRight: 10,
  },
  hairReferenceCard: {
    width: 78,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    padding: 5,
    gap: 5,
  },
  hairReferenceCardOn: {
    borderColor: C.rose,
    backgroundColor: '#FFF0F7',
  },
  hairReferenceThumb: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#FFF9FC',
    backgroundColor: '#FFD6E8',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hairReferenceImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  hairReferenceInitial: {
    color: C.white,
    fontSize: 20,
    fontWeight: '900',
  },
  hairReferenceLabel: {
    color: C.white,
    fontSize: 9,
    fontWeight: '900',
    textAlign: 'center',
  },
  hairReferenceLabelOn: {
    color: C.rose,
  },
  catalogRail: {
    gap: 10,
    paddingRight: 10,
  },
  catalogDrawerRail: {
    gap: 8,
    paddingRight: 10,
    maxHeight: 310,
  },
  catalogDrawerColumn: {
    width: 136,
    gap: 8,
  },
  catalogGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    paddingRight: 0,
  },
  catalogCard: {
    width: 182,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,127,176,0.46)',
    backgroundColor: '#FFF0F7',
    overflow: 'hidden',
  },
  catalogCardGrid: {
    width: '31.7%',
    minWidth: 118,
    maxWidth: 170,
  },
  catalogCardDrawer: {
    width: 136,
  },
  catalogCardOn: {
    borderColor: C.gold,
    shadowColor: C.gold,
    shadowOpacity: 0.26,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  catalogArtWrap: {
    width: '100%',
    aspectRatio: 3 / 4,
    backgroundColor: C.white,
    position: 'relative',
  },
  catalogArtWrapDrawer: {
    aspectRatio: 1.1,
  },
  catalogArt: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  catalogTextArt: {
    width: '100%',
    height: '100%',
    backgroundColor: '#FFE3EF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    gap: 8,
  },
  catalogTextArtTitle: {
    color: C.white,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  catalogTextArtSlot: {
    color: C.rose,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  themedArt: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    position: 'relative',
  },
  themedArtLace: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 3,
    borderStyle: 'dashed',
    borderRadius: 8,
    opacity: 0.74,
  },
  themedArtDots: {
    ...StyleSheet.absoluteFillObject,
  },
  themedArtDot: {
    position: 'absolute',
    fontSize: 10,
    fontWeight: '900',
    opacity: 0.58,
  },
  themedProductFrame: {
    width: '70%',
    minHeight: 88,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    overflow: 'hidden',
  },
  themedProductHanger: {
    position: 'absolute',
    top: 7,
    width: 42,
    height: 3,
    borderRadius: 3,
    opacity: 0.65,
  },
  themedProductShine: {
    position: 'absolute',
    right: 12,
    top: 24,
    width: 4,
    height: 44,
    borderRadius: 4,
    opacity: 0.3,
    transform: [{ rotate: '18deg' }],
  },
  themedArtShape: {
    fontSize: 26,
    lineHeight: 31,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  garmentSketch: {
    width: 88,
    height: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  garmentWaist: {
    width: 56,
    height: 6,
    borderRadius: 4,
    marginBottom: 2,
  },
  garmentPantsLegs: {
    flexDirection: 'row',
    gap: 7,
    alignItems: 'flex-start',
  },
  garmentPantLeg: {
    width: 22,
    height: 48,
    borderRadius: 7,
    borderWidth: 2,
    overflow: 'hidden',
  },
  garmentSkirt: {
    width: 68,
    height: 48,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderWidth: 2,
    overflow: 'hidden',
  },
  garmentDressTop: {
    width: 44,
    height: 28,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderWidth: 2,
    marginBottom: -1,
    overflow: 'hidden',
  },
  garmentDressBottom: {
    width: 70,
    height: 42,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderWidth: 2,
    overflow: 'hidden',
  },
  garmentJacketRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  garmentSleeve: {
    width: 18,
    height: 54,
    borderRadius: 9,
    borderWidth: 2,
  },
  garmentJacketBody: {
    width: 48,
    height: 58,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    paddingTop: 7,
    overflow: 'hidden',
  },
  garmentCollar: {
    width: 22,
    height: 5,
    borderRadius: 5,
  },
  garmentPlacket: {
    width: 4,
    height: 35,
    borderRadius: 4,
    marginTop: 5,
    opacity: 0.78,
  },
  garmentTop: {
    width: 66,
    height: 50,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    paddingTop: 8,
    overflow: 'hidden',
  },
  garmentPatternLayer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  garmentStripe: {
    position: 'absolute',
    left: -8,
    width: '130%',
    height: 3,
    borderRadius: 3,
    opacity: 0.26,
    transform: [{ rotate: '-12deg' }],
  },
  garmentMotifMark: {
    position: 'absolute',
    fontSize: 9,
    lineHeight: 11,
    fontWeight: '900',
    opacity: 0.36,
  },
  garmentShineSlash: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 5,
    height: 48,
    borderRadius: 5,
    opacity: 0.35,
    transform: [{ rotate: '19deg' }],
  },
  garmentShineSlashSmall: {
    right: 21,
    top: 18,
    height: 25,
    width: 3,
    opacity: 0.18,
  },
  shoeSketch: {
    width: 88,
    height: 62,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 8,
  },
  shoeLow: {
    width: 34,
    height: 18,
    borderRadius: 12,
    borderWidth: 2,
    position: 'relative',
  },
  shoeBoot: {
    width: 30,
    height: 44,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderBottomLeftRadius: 15,
    borderBottomRightRadius: 9,
    borderWidth: 2,
    position: 'relative',
  },
  shoeSecond: {
    transform: [{ rotate: '7deg' }],
  },
  shoeSole: {
    position: 'absolute',
    left: 2,
    right: -4,
    bottom: -4,
    height: 5,
    borderRadius: 6,
    opacity: 0.72,
  },
  shoeHeel: {
    position: 'absolute',
    right: 2,
    bottom: -14,
    width: 6,
    height: 14,
    borderRadius: 3,
    opacity: 0.7,
  },
  shoeStrap: {
    position: 'absolute',
    left: 5,
    right: 5,
    top: 5,
    height: 4,
    borderRadius: 4,
    opacity: 0.62,
  },
  themedArtName: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '900',
    textAlign: 'center',
  },
  themedArtSlot: {
    marginTop: 3,
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
    opacity: 0.75,
  },
  noneArtWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF9FC',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,127,176,0.25)',
  },
  noneArtMark: {
    color: C.white,
    fontSize: 22,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  catalogNumber: {
    position: 'absolute',
    left: 7,
    top: 7,
    minWidth: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: C.rose,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  catalogNumberTxt: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
  },
  catalogZoomBtn: {
    position: 'absolute',
    right: 7,
    top: 7,
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: 'rgba(141,49,98,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,249,252,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catalogFavBtn: {
    position: 'absolute',
    right: 7,
    top: 42,
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: 'rgba(141,49,98,0.76)',
    borderWidth: 1,
    borderColor: 'rgba(255,249,252,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catalogFavBtnOn: {
    backgroundColor: C.gold,
    borderColor: C.gold,
  },
  catalogNewBadge: {
    position: 'absolute',
    left: 39,
    top: 7,
    borderRadius: 7,
    backgroundColor: '#24B37A',
    paddingHorizontal: 7,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catalogNewBadgeTxt: {
    color: '#FFF9FC',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  catalogOnBadge: {
    position: 'absolute',
    left: 7,
    right: 7,
    bottom: 7,
    borderRadius: 7,
    backgroundColor: 'rgba(224,187,82,0.92)',
    paddingVertical: 5,
    alignItems: 'center',
  },
  catalogOnBadgeTxt: {
    color: C.black,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  catalogBody: {
    padding: 9,
    gap: 3,
  },
  catalogBodyDrawer: {
    paddingHorizontal: 7,
    paddingVertical: 6,
    gap: 2,
  },
  catalogName: {
    color: C.white,
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '900',
    minHeight: 30,
  },
  catalogRarity: {
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  catalogBoost: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
  },
  catalogHint: {
    color: C.pale,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
  },
  catalogEmptyFilter: {
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 12,
    gap: 4,
  },
  filterModalOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  filterModalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(43,18,33,0.42)',
  },
  filterModalCard: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '92%',
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FF7FB0',
    backgroundColor: '#FFF9FC',
    padding: 14,
    gap: 12,
  },
  collectionLabCard: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '90%',
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FF7FB0',
    backgroundColor: '#FFF9FC',
    padding: 14,
    gap: 10,
  },
  collectionLabBody: {
    gap: 10,
    paddingBottom: 12,
  },
  collectionInput: {
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    color: C.white,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: '800',
  },
  collectionTextArea: {
    minHeight: 92,
    textAlignVertical: 'top',
  },
  collectionPreviewBtn: {
    minHeight: 42,
    borderRadius: 8,
    backgroundColor: C.rose,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  collectionPreviewBtnTxt: {
    color: '#FFF9FC',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  collectionPreviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  collectionPreviewItem: {
    width: '48%',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF7FB',
    padding: 8,
    gap: 6,
  },
  collectionPreviewArt: {
    width: '100%',
    aspectRatio: 3 / 4,
  },
  collectionPreviewName: {
    color: C.white,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '900',
  },
  collectionPreviewMeta: {
    color: C.rose,
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  filterModalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  filterModalTitle: {
    color: C.white,
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '900',
    marginTop: 2,
  },
  filterGroupLabel: {
    color: C.rose,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  filterChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  filterChip: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  filterChipOn: {
    backgroundColor: C.rose,
    borderColor: C.rose,
  },
  filterChipTxt: {
    color: C.white,
    fontSize: 11,
    fontWeight: '900',
  },
  filterChipTxtOn: {
    color: '#FFF9FC',
  },
  filterModalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 4,
  },
  filterResetBtn: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    alignItems: 'center',
    paddingVertical: 12,
  },
  filterResetTxt: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
  },
  filterApplyBtn: {
    flex: 1.2,
    borderRadius: 8,
    backgroundColor: C.rose,
    borderBottomWidth: 4,
    borderBottomColor: '#C62E71',
    alignItems: 'center',
    paddingVertical: 12,
  },
  filterApplyTxt: {
    color: '#FFF9FC',
    fontSize: 12,
    fontWeight: '900',
  },
  dollEditorCard: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '94%',
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FF7FB0',
    backgroundColor: '#FFF9FC',
    padding: 14,
    gap: 12,
  },
  dollEditorBody: {
    gap: 12,
    paddingBottom: 4,
  },
  dollChipRail: {
    gap: 7,
    paddingRight: 12,
  },
  dollChip: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  dollChipOn: {
    backgroundColor: C.rose,
    borderColor: C.rose,
  },
  dollChipTxt: {
    color: C.white,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'capitalize',
  },
  dollChipTxtOn: {
    color: '#FFF9FC',
  },
  dollChipInspo: {
    backgroundColor: '#F8E0FF',
    borderColor: '#D8A4FF',
  },
  dollChipInspoTxt: {
    color: '#6E2A95',
  },
  dollChipDisabled: {
    opacity: 0.5,
  },
  inspoStatusOk: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#F8E0FF',
    borderWidth: 1,
    borderColor: '#D8A4FF',
    gap: 4,
  },
  inspoStatusErr: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FFE4E4',
    borderWidth: 1,
    borderColor: '#FFB4B4',
  },
  inspoStatusEyebrow: {
    color: '#6E2A95',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inspoStatusTxt: {
    color: '#3A1A4F',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
  inspoStatusErrTxt: {
    color: '#A02929',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
  inspoStatusHint: {
    color: '#6E2A95',
    fontSize: 11,
    fontStyle: 'italic',
    marginTop: 4,
  },
  dollGuidePanel: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFD6E8',
    backgroundColor: '#FFF0F7',
    padding: 9,
    gap: 8,
  },
  dollGuideIntro: {
    color: C.pale,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
  },
  dollGuideStack: {
    gap: 8,
  },
  dollGuideCard: {
    minHeight: 112,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FFE3EF',
  },
  dollGuideImage: {
    borderRadius: 8,
  },
  dollGuideShade: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 10,
  },
  dollGuideTitle: {
    color: '#FFF9FC',
    fontSize: 14,
    fontWeight: '900',
  },
  dollGuideCopy: {
    color: '#FFEAF3',
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
    marginTop: 3,
  },
  dollFieldRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dollInputGroup: {
    flex: 1,
    gap: 6,
  },
  dollAgeGroup: {
    width: 126,
    gap: 6,
  },
  dollInput: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    color: C.white,
    fontSize: 14,
    fontWeight: '900',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  dollAgeStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    overflow: 'hidden',
  },
  dollStepBtn: {
    width: 34,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF9FC',
  },
  dollStepTxt: {
    color: C.rose,
    fontSize: 18,
    fontWeight: '900',
  },
  dollAgeTxt: {
    flex: 1,
    textAlign: 'center',
    color: C.white,
    fontSize: 14,
    fontWeight: '900',
  },
  bodyShapeRail: {
    gap: 10,
    paddingRight: 14,
    paddingVertical: 2,
  },
  bodyShapeCard: {
    width: 104,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 9,
    gap: 6,
    alignItems: 'center',
  },
  bodyShapeCardOn: {
    backgroundColor: '#FFE1EF',
    borderColor: C.rose,
    borderWidth: 2,
  },
  bodySilhouetteStage: {
    width: '100%',
    borderRadius: 8,
    backgroundColor: '#FFF9FC',
    borderWidth: 1,
    borderColor: '#FFD0E3',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 5,
  },
  bodySilhouetteStageOn: {
    backgroundColor: '#FFF6C9',
    borderColor: '#F2C84B',
  },
  bodySilhouetteHead: {
    backgroundColor: '#8D3162',
    marginBottom: 3,
  },
  bodySilhouetteTorso: {
    backgroundColor: '#D84A8A',
  },
  bodySilhouetteWaist: {
    backgroundColor: '#B73A76',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  bodySilhouetteHips: {
    backgroundColor: '#D84A8A',
  },
  bodySilhouetteLegs: {
    flexDirection: 'row',
    gap: 5,
    marginTop: 2,
  },
  bodySilhouetteLeg: {
    width: 8,
    borderRadius: 7,
    backgroundColor: '#8D3162',
  },
  bodyShapeName: {
    color: C.white,
    fontSize: 11,
    fontWeight: '900',
    textAlign: 'center',
  },
  bodyShapeNameOn: {
    color: '#7B2352',
  },
  zoomModalOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 130,
    backgroundColor: '#FFD6E8',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  zoomModalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(141,49,98,0.18)',
  },
  zoomModalCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '92%',
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FFF9FC',
    backgroundColor: 'rgba(255,249,252,0.96)',
    padding: 10,
    gap: 10,
    shadowColor: '#8D3162',
    shadowOpacity: 0.28,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 18 },
    elevation: 20,
  },
  zoomModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  zoomModalTitle: {
    flex: 1,
    color: C.white,
    fontSize: 16,
    fontWeight: '900',
  },
  zoomModalViewport: {
    borderRadius: 8,
    borderWidth: 6,
    borderStyle: 'dashed',
    borderColor: '#FFF9FC',
    backgroundColor: '#FFE3EF',
    maxHeight: 520,
    padding: 5,
  },
  zoomModalContent: {
    minHeight: 360,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  zoomModalImage: {
    width: '100%',
    aspectRatio: 3 / 4,
    resizeMode: 'contain',
  },
  zoomControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  zoomControlBtn: {
    width: 42,
    height: 36,
    borderRadius: 8,
    backgroundColor: C.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomControlTxt: {
    color: '#FFF9FC',
    fontSize: 20,
    lineHeight: 22,
    fontWeight: '900',
  },
  zoomLevelTxt: {
    minWidth: 54,
    textAlign: 'center',
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
  },
  catalogZoomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(43,18,33,0.18)',
  },
  catalogZoomCard: {
    position: 'absolute',
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#FFF9FC',
    backgroundColor: '#FFF9FC',
    overflow: 'hidden',
    shadowColor: '#8D3162',
    shadowOpacity: 0.35,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 18 },
    elevation: 18,
  },
  catalogZoomArt: {
    width: '100%',
    resizeMode: 'cover',
    backgroundColor: '#FFE3EF',
  },
  catalogZoomLabel: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 2,
    backgroundColor: '#FFF9FC',
  },
  catalogZoomName: {
    color: C.white,
    fontSize: 14,
    fontWeight: '900',
  },
  catalogZoomMeta: {
    color: C.rose,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },

  // Photo studio gallery
  galleryPanel: {
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    padding: 10,
    gap: 10,
  },
  galleryPanelCompact: {
    maxHeight: 430,
    overflow: 'hidden',
  },
  galleryHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  galleryRail: {
    gap: 10,
    paddingRight: 10,
  },
  galleryCard: {
    width: 172,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,127,176,0.46)',
    backgroundColor: '#FFF0F7',
    padding: 8,
    gap: 7,
  },
  galleryCardCompact: {
    width: 214,
  },
  galleryCardOn: {
    borderColor: C.gold,
    backgroundColor: '#FFF8D8',
  },
  historyModalCard: {
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 6,
    gap: 7,
  },
  historyModalImage: {
    borderRadius: 8,
    backgroundColor: '#FFE3EF',
    overflow: 'hidden',
    position: 'relative',
  },
  historyPinchViewport: {
    width: '100%',
    height: '100%',
  },
  historyModalPhoto: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
    backgroundColor: '#FFE3EF',
  } as any,
  galleryImage: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: 8,
    resizeMode: 'cover',
    backgroundColor: '#FFE3EF',
  },
  galleryImageWrap: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: 8,
    backgroundColor: '#FFE3EF',
    overflow: 'hidden',
    position: 'relative',
  },
  feedPanel: {
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    padding: 12,
    gap: 12,
  },
  feedHero: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  feedTitle: {
    color: C.white,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '900',
    marginTop: 2,
  },
  feedMeta: {
    color: C.gold,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  feedIntro: {
    color: C.pale,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '800',
  },
  feedCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,127,176,0.42)',
    backgroundColor: '#FFF0F7',
    padding: 10,
    gap: 9,
  },
  feedCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  feedAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.rose,
    borderWidth: 2,
    borderColor: '#FFF9FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedAvatarTxt: {
    color: '#FFF9FC',
    fontSize: 18,
    fontWeight: '900',
  },
  feedHeadCopy: {
    flex: 1,
  },
  feedMuseName: {
    color: C.white,
    fontSize: 15,
    fontWeight: '900',
  },
  feedHeadline: {
    color: C.pale,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginTop: 1,
  },
  feedDate: {
    color: C.muted,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  feedBody: {
    color: '#3A1A2A',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '800',
  },
  feedPhotoRow: {
    minHeight: 82,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFD6E8',
    backgroundColor: '#FFF9FC',
    padding: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  feedPhoto: {
    width: 58,
    height: 70,
    borderRadius: 8,
    backgroundColor: '#FFE3EF',
  },
  feedPhotoCopy: {
    flex: 1,
  },
  feedPhotoTitle: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
  },
  feedPhotoSub: {
    color: C.pale,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  feedTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  feedTag: {
    maxWidth: 160,
    borderRadius: 8,
    backgroundColor: '#FFE3EF',
    color: C.white,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 10,
    fontWeight: '900',
  },
  feedComment: {
    borderLeftWidth: 3,
    borderLeftColor: C.gold,
    backgroundColor: '#FFF9FC',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  feedCommentTxt: {
    color: C.pale,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '800',
  },
  galleryHoldBadge: {
    position: 'absolute',
    left: 7,
    bottom: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(242,200,75,0.92)',
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  galleryHoldBadgeTxt: {
    color: C.black,
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  galleryAvatarBadge: {
    position: 'absolute',
    top: 14,
    right: 14,
    borderRadius: 7,
    backgroundColor: C.gold,
    color: C.black,
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
    paddingHorizontal: 7,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  galleryDate: {
    color: C.rose,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  galleryPatch: {
    color: C.pale,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    minHeight: 28,
  },
  galleryActions: {
    flexDirection: 'row',
    gap: 6,
  },
  galleryBtnPrimary: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: C.rose,
    alignItems: 'center',
    paddingVertical: 8,
  },
  galleryBtnPrimaryTxt: {
    color: '#FFF9FC',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  galleryBtnGhost: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    alignItems: 'center',
    paddingVertical: 8,
  },
  galleryBtnGhostTxt: {
    color: C.pale,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  galleryBtnReEquip: {
    borderRadius: 8,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.rose,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  galleryBtnReEquipTxt: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  rerunStack: {
    gap: 5,
  },
  rerunBtn: {
    borderRadius: 7,
    backgroundColor: '#FFF9FC',
    borderWidth: 1,
    borderColor: '#FFD6E8',
    paddingHorizontal: 7,
    paddingVertical: 6,
  },
  rerunBtnOff: {
    opacity: 0.45,
  },
  rerunBtnTxt: {
    color: C.white,
    fontSize: 9,
    fontWeight: '900',
  },
  galleryEmpty: {
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 12,
    gap: 4,
  },
  galleryEmptyTitle: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
  },
  galleryEmptyTxt: {
    color: C.pale,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
  },

  // Fitting room
  fittingRoom: {
    height: 220,
    marginBottom: 0,
  },
  fittingRoomImg: {
    resizeMode: 'cover',
  },
  fittingShade: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 14,
  },
  fittingTitle: {
    color: C.white,
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 20,
    flex: 1,
  },
  fittingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  genBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(224, 187, 82, 0.85)',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
  },
  genBadgeErr: {
    backgroundColor: 'rgba(255, 91, 91, 0.85)',
  },
  genBadgeTxt: {
    color: C.black,
    fontSize: 11,
    fontWeight: '900',
  },
  regenBtn: {
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    backgroundColor: C.gold,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  regenBtnTxt: {
    color: C.black,
    fontSize: 11,
    fontWeight: '900',
  },

  // Photo reveal
  photoRevealOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 90,
    backgroundColor: '#FFD6E8',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  polkaLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  polkaDot: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: '#FFF9FC',
  },
  photoRevealCard: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '94%',
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FFF9FC',
    backgroundColor: 'rgba(255,249,252,0.94)',
    padding: 12,
    gap: 10,
    shadowColor: '#8D3162',
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
  },
  photoRevealTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  photoRevealTitle: {
    color: C.white,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: '900',
    marginTop: 2,
  },
  photoRevealClose: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#FFF0F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoRevealFrame: {
    alignSelf: 'center',
    minHeight: 360,
    maxHeight: 640,
    borderRadius: 8,
    borderWidth: 6,
    borderColor: '#FFF9FC',
    borderStyle: 'dashed',
    backgroundColor: '#FFE3EF',
    overflow: 'hidden',
    padding: 6,
  },
  photoRevealImage: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
    resizeMode: 'contain',
    backgroundColor: '#FFE3EF',
  },
  photoRevealImageStatus: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,240,247,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  photoRevealLoading: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: '#FFF0F7',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  photoRevealLoadingTxt: {
    color: C.white,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '900',
    textAlign: 'center',
  },
  photoRevealPrompt: {
    color: C.pale,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
  },
  diptychToggleRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    marginBottom: 4,
  },
  diptychTab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 18,
    backgroundColor: '#FFE5F0',
    borderWidth: 1,
    borderColor: '#F8B5D2',
    alignItems: 'center',
  },
  diptychTabOn: {
    backgroundColor: '#8D3162',
    borderColor: '#8D3162',
  },
  diptychTabTxt: {
    color: '#8D3162',
    fontSize: 11,
    fontWeight: '900',
  },
  diptychTabTxtOn: {
    color: '#FFFFFF',
  },
  photoRevealActions: {
    flexDirection: 'row',
    gap: 10,
  },
  photoRevealSecondary: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FF9AC2',
    backgroundColor: '#FFF9FC',
    paddingVertical: 13,
    alignItems: 'center',
  },
  photoRevealSecondaryTxt: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
  },
  photoRevealPrimary: {
    flex: 1.2,
    borderRadius: 8,
    backgroundColor: C.rose,
    borderBottomWidth: 4,
    borderBottomColor: '#C62E71',
    paddingVertical: 13,
    alignItems: 'center',
  },
  photoRevealPrimaryOff: {
    opacity: 0.48,
  },
  photoRevealPrimaryTxt: {
    color: '#FFF9FC',
    fontSize: 12,
    fontWeight: '900',
  },

  // Compact muse / scene modals
  switcherOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 120,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  switcherBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(43,18,33,0.48)',
  },
  switcherPanel: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '92%',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FF7FB0',
    backgroundColor: '#FFF9FC',
    padding: 12,
    gap: 12,
  },
  switcherHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  switcherTitle: {
    color: C.white,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '900',
    marginTop: 2,
  },
  switcherGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingBottom: 4,
  },
  switcherMuseCard: {
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 4,
  },
  switcherMuseCardOn: {
    borderColor: C.gold,
    backgroundColor: '#FFF8D8',
    borderWidth: 2,
  },
  switcherMuseImage: {
    borderRadius: 8,
    backgroundColor: '#FFE3EF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  switcherInitialWrap: {
    width: '100%',
    height: '100%',
    backgroundColor: '#FFE3EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switcherInitial: {
    color: C.white,
    fontSize: 42,
    fontWeight: '900',
  },
  switcherMuseName: {
    color: '#FFF9FC',
    fontSize: 13,
    fontWeight: '900',
    textAlign: 'center',
  },
  switcherMuseNamePill: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(141,49,98,0.82)',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  companionRemoveBubble: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(141,49,98,0.88)',
    borderWidth: 1,
    borderColor: '#FFF9FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switcherMuseMeta: {
    color: C.rose,
    fontSize: 10,
    fontWeight: '900',
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  switcherUseBtn: {
    borderRadius: 8,
    overflow: 'hidden',
  },
  switcherUseGlass: {
    minHeight: 46,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  switcherUseTxt: {
    color: '#FFF9FC',
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  sceneLibraryOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 118,
    justifyContent: 'flex-end',
  },
  sceneLibraryBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(43,18,33,0.42)',
  },
  sceneLibraryPanel: {
    maxHeight: '86%',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: '#FF7FB0',
    backgroundColor: '#FFF9FC',
    padding: 12,
    gap: 10,
  },
  sceneLibraryBody: {
    gap: 16,
    paddingBottom: 16,
  },
  sceneLibrarySection: {
    gap: 8,
  },
  sceneLibrarySectionTitle: {
    color: C.white,
    fontSize: 14,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  sceneLibraryRail: {
    gap: 10,
    paddingRight: 12,
  },
  sceneLibraryCard: {
    width: 210,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 8,
    gap: 8,
  },
  sceneLibraryCardOn: {
    borderColor: C.gold,
    backgroundColor: '#FFF8D8',
  },
  sceneLibraryThumb: {
    height: 118,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  sceneLibraryThumbImage: {
    borderRadius: 8,
  },
  sceneLibraryPhotoShade: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
    padding: 9,
  },
  sceneLibraryIconBubble: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1.5,
    backgroundColor: 'rgba(43,18,33,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sceneLibraryCopy: {
    gap: 3,
  },
  sceneLibraryTag: {
    color: C.rose,
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  sceneLibraryName: {
    color: C.white,
    fontSize: 14,
    fontWeight: '900',
  },
  sceneLibrarySub: {
    color: C.pale,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
  },
  profileCropOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 130,
    backgroundColor: '#FFD6E8',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  profileCropPanel: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '94%',
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FFF9FC',
    backgroundColor: 'rgba(255,249,252,0.96)',
    padding: 12,
    gap: 10,
  },
  profileCropStage: {
    alignSelf: 'center',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 6,
    borderColor: '#FFF9FC',
    backgroundColor: '#FFE3EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileCropImage: {
    resizeMode: 'cover',
    objectFit: 'cover',
    objectPosition: 'center top',
  } as any,
  profileCropSquare: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 2,
    borderColor: C.gold,
    borderRadius: 2,
  },
  profileCropHint: {
    color: C.pale,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
    textAlign: 'center',
  },

  // Saved named fits
  savedFitsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  savedFitRail: {
    gap: 10,
    paddingRight: 14,
  },
  savedFitCard: {
    width: 138,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,127,176,0.46)',
    backgroundColor: '#FFF0F7',
    padding: 8,
    gap: 6,
  },
  savedFitThumb: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 8,
    backgroundColor: '#FFE3EF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  savedFitImg: {
    width: '100%',
    height: '100%',
  },
  savedFitIcon: {
    color: C.rose,
    fontSize: 26,
    fontWeight: '900',
  },
  savedFitName: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
  },
  savedFitMeta: {
    color: C.muted,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },

  // Closet subtabs
  ctabs: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  ctab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
    backgroundColor: '#FFF0F7',
  },
  ctabOn: {
    backgroundColor: C.rose,
    borderColor: C.rose,
  },
  ctabTxt: {
    color: C.muted,
    fontSize: 10,
    fontWeight: '900',
  },
  ctabTxtOn: {
    color: C.white,
  },

  // Section
  section: {
    paddingHorizontal: 14,
    paddingBottom: 16,
    gap: 10,
  },
  sectionLabel: {
    color: C.rose,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  velvetSectionLabel: {
    color: '#E9C988',
  },
  sectionSubLabel: {
    color: C.muted,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginTop: 4,
  },
  bodyTxt: {
    color: C.pale,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  collectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  collectionHeaderVelvet: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(201,146,88,0.45)',
    backgroundColor: '#2D111E',
    padding: 10,
  },
  collectionSub: {
    color: C.pale,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    marginTop: 3,
  },
  collectionSubVelvet: {
    color: '#D9A9AA',
  },
  collectionAddBtn: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: C.rose,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFF9FC',
  },
  collectionAddPlus: {
    color: '#FFF9FC',
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '900',
  },
  collectionRail: {
    gap: 10,
    paddingTop: 10,
    paddingRight: 14,
  },
  collectionCard: {
    width: 156,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    padding: 8,
    gap: 6,
  },
  collectionCardName: {
    color: C.white,
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '900',
  },
  collectionCardMeta: {
    color: C.rose,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  collectionThumb: {
    width: '100%',
    aspectRatio: 1.18,
    borderRadius: 8,
    overflow: 'hidden',
    padding: 10,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#FFF9FC',
    position: 'relative',
  },
  collectionThumbLarge: {
    aspectRatio: 1.35,
    minHeight: 210,
  },
  collectionPatternRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  collectionMiniItem: {
    width: 34,
    height: 30,
    borderRadius: 8,
    borderWidth: 2,
    backgroundColor: 'rgba(255,255,255,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  collectionMiniShape: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '900',
  },
  collectionThumbName: {
    fontSize: 16,
    lineHeight: 19,
    fontWeight: '900',
    textAlign: 'center',
  },
  collectionThumbDesc: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '800',
    textAlign: 'center',
    opacity: 0.78,
  },

  // Item grid
  itemGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  itemCard: {
    width: '48%',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,127,176,0.46)',
    backgroundColor: '#FFF0F7',
    overflow: 'hidden',
  },
  itemLocked: {
    opacity: 0.5,
    borderStyle: 'dashed',
  },
  itemOn: {
    borderColor: C.gold,
    backgroundColor: '#FFF8D8',
  },
  itemArt: {
    width: '100%',
    height: 90,
    backgroundColor: C.white,
  },
  noneClassicArt: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF9FC',
  },
  noneClassicTxt: {
    color: C.white,
    fontSize: 18,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  itemBody: {
    padding: 8,
    gap: 3,
  },
  itemNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  itemName: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
    flex: 1,
  },
  itemOnBadge: {
    backgroundColor: C.gold,
    color: C.black,
    fontSize: 9,
    fontWeight: '900',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  itemRarity: {
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  itemFlavor: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
  },
  itemDupe: {
    color: C.gold,
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },

  // Menu stat bars
  mBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mBarLabel: {
    width: 64,
    color: C.pale,
    fontSize: 11,
    fontWeight: '900',
  },
  mBarTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFD6E8',
    overflow: 'hidden',
  },
  mBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  mBarVal: {
    width: 26,
    color: C.white,
    fontSize: 11,
    fontWeight: '900',
    textAlign: 'right',
  },

  // Story / clique rows
  row: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 4,
    backgroundColor: '#4E3A3E',
  },
  dotOpen: {
    backgroundColor: C.green,
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    color: C.white,
    fontSize: 14,
    fontWeight: '900',
  },
  rowSub: {
    color: C.pale,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },
  rowUnlock: {
    color: C.gold,
    fontSize: 11,
    fontWeight: '800',
  },
  rewardDay: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#2E2124',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardDayOn: {
    backgroundColor: C.gold,
  },
  rewardDayTxt: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '900',
  },
  rewardDayTxtOn: {
    color: C.black,
  },

  // Clique
  initial: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: C.wine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialOpen: {
    backgroundColor: C.green,
  },
  initialTxt: {
    color: C.white,
    fontSize: 16,
    fontWeight: '900',
  },

  // ─ Unlock modal ─
  unlockOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    zIndex: 100,
  },
  unlockBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(14,11,12,0.92)',
  },
  unlockCard: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 18,
    backgroundColor: C.panel,
    borderWidth: 2,
    borderColor: C.gold,
    padding: 22,
    alignItems: 'center',
    gap: 10,
    shadowColor: C.gold,
    shadowOpacity: 0.4,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 0 },
  },
  lootCard: {
    maxWidth: 520,
    borderRadius: 8,
    padding: 18,
    backgroundColor: '#21041D',
    borderColor: C.gold,
    overflow: 'hidden',
  },
  lootTopRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  lootTopCopy: {
    flex: 1,
    gap: 4,
  },
  lootTitle: {
    color: '#FFE7A9',
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '900',
  },
  lootSub: {
    color: '#F2C9D6',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '800',
  },
  lootCloseBtn: {
    width: 42,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(242,200,75,0.42)',
    backgroundColor: 'rgba(255,247,251,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lootStage: {
    width: '100%',
    height: 378,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(242,200,75,0.4)',
    backgroundColor: '#330824',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: 4,
  },
  lootGlow: {
    position: 'absolute',
    width: 330,
    height: 330,
    borderRadius: 165,
    backgroundColor: 'rgba(255,208,102,0.45)',
    shadowColor: C.gold,
    shadowOpacity: 1,
    shadowRadius: 42,
    shadowOffset: { width: 0, height: 0 },
  },
  lootFlash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFF6CF',
  },
  lootPack: {
    width: 214,
    height: 256,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FFE5A3',
    backgroundColor: '#5A0D44',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: C.gold,
    shadowOpacity: 0.7,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 0 },
  },
  lootPackLip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 52,
    backgroundColor: '#7F185F',
    borderBottomWidth: 2,
    borderBottomColor: '#FFE5A3',
  },
  lootPackSeal: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#FFF5D5',
    marginTop: 22,
    zIndex: 2,
  },
  lootPackCount: {
    color: '#FFF5D5',
    fontSize: 48,
    lineHeight: 54,
    fontWeight: '900',
    marginTop: 8,
    zIndex: 2,
  },
  lootPackLabel: {
    color: '#F2C9D6',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    zIndex: 2,
  },
  lootPackStripe: {
    position: 'absolute',
    width: 72,
    height: 340,
    backgroundColor: 'rgba(255,255,255,0.12)',
    transform: [{ rotate: '18deg' }],
    right: 12,
    top: -40,
  },
  lootRevealCard: {
    width: '78%',
    maxWidth: 310,
    minHeight: 336,
    borderRadius: 8,
    borderWidth: 3,
    backgroundColor: '#FFF7FB',
    padding: 10,
    alignItems: 'center',
    shadowColor: C.gold,
    shadowOpacity: 0.85,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 0 },
  },
  lootRarityBand: {
    width: '100%',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  lootRarityTxt: {
    color: C.black,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  lootProgressTxt: {
    color: C.black,
    fontSize: 11,
    fontWeight: '900',
  },
  lootItemImageFrame: {
    width: '100%',
    height: 196,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FFE3EF',
    borderWidth: 1,
    borderColor: '#FF9AC2',
  },
  lootItemImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  lootItemSlot: {
    color: C.rose,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 1.1,
    marginTop: 10,
  },
  lootItemName: {
    color: C.white,
    fontSize: 22,
    lineHeight: 25,
    fontWeight: '900',
    textAlign: 'center',
    marginTop: 2,
  },
  lootBoostPill: {
    marginTop: 8,
    borderRadius: 8,
    backgroundColor: C.gold,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lootBoostTxt: {
    color: C.black,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '900',
  },
  lootSparkRow: {
    position: 'absolute',
    bottom: 12,
    flexDirection: 'row',
    gap: 18,
  },
  lootSpark: {
    color: '#FFE5A3',
    fontSize: 18,
    fontWeight: '900',
  },
  lootMeter: {
    width: '100%',
    height: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255,247,251,0.14)',
    overflow: 'hidden',
  },
  lootMeterFill: {
    height: '100%',
    borderRadius: 8,
    backgroundColor: C.gold,
  },
  lootBtnDisabled: {
    opacity: 0.62,
  },
  giftCard: {
    maxWidth: 500,
    borderRadius: 8,
    paddingHorizontal: 18,
  },
  giftBagStage: {
    width: '100%',
    height: 150,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  giftBagHandle: {
    width: 98,
    height: 56,
    borderWidth: 5,
    borderColor: C.gold,
    borderBottomWidth: 0,
    borderTopLeftRadius: 44,
    borderTopRightRadius: 44,
    opacity: 0.9,
    marginBottom: -22,
  },
  giftBagBody: {
    width: 172,
    height: 118,
    borderRadius: 8,
    backgroundColor: '#2A0824',
    borderWidth: 2,
    borderColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  giftBagShine: {
    position: 'absolute',
    left: -28,
    top: -24,
    width: 86,
    height: 170,
    backgroundColor: 'rgba(255,255,255,0.12)',
    transform: [{ rotate: '18deg' }],
  },
  giftRibbon: {
    position: 'absolute',
    top: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
  },
  giftRibbonTail: {
    width: 44,
    height: 28,
    backgroundColor: C.rose,
    borderRadius: 8,
    transform: [{ rotate: '-16deg' }],
  },
  giftRibbonKnot: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: C.gold,
    marginHorizontal: -8,
    zIndex: 2,
  },
  giftBagMark: {
    color: C.gold,
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 34,
  },
  unlockEyebrow: {
    color: C.gold,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  unlockArtWrap: {
    width: '100%',
    aspectRatio: 1,
    maxHeight: 320,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: C.white,
    marginVertical: 4,
  },
  unlockArtImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  unlockRarity: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  unlockName: {
    color: C.white,
    fontSize: 26,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 30,
  },
  unlockFlavor: {
    color: C.pale,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
    fontStyle: 'italic',
  },
  unlockBoostPill: {
    backgroundColor: C.lift,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 4,
  },
  unlockBoostTxt: {
    color: C.gold,
    fontSize: 12,
    fontWeight: '900',
    textAlign: 'center',
  },
  giftCountRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    justifyContent: 'center',
    marginTop: 4,
  },
  giftCountPill: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: C.lift,
    borderWidth: 1,
    borderColor: C.line,
    paddingVertical: 8,
    alignItems: 'center',
  },
  giftCountNum: {
    color: C.gold,
    fontSize: 18,
    fontWeight: '900',
  },
  giftCountLabel: {
    color: C.pale,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  giftPreviewRail: {
    gap: 10,
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  giftPreviewTile: {
    width: 96,
    gap: 5,
  },
  giftPreviewArt: {
    width: 96,
    height: 120,
  },
  giftPreviewName: {
    color: C.pale,
    fontSize: 10,
    fontWeight: '900',
    lineHeight: 12,
    textAlign: 'center',
  },
  unlockBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
    width: '100%',
  },
  unlockBtnSecondary: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
  },
  unlockBtnSecondaryTxt: {
    color: C.pale,
    fontSize: 13,
    fontWeight: '900',
  },
  unlockBtnPrimary: {
    flex: 1.4,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: C.gold,
    alignItems: 'center',
  },
  unlockBtnPrimaryTxt: {
    color: C.black,
    fontSize: 14,
    fontWeight: '900',
  },

  // ─ Now Wearing strip ─
  wearingRow: {
    gap: 8,
    paddingRight: 14,
  },
  wearingTile: {
    width: 88,
    alignItems: 'center',
    gap: 4,
  },
  wearingArtFrame: {
    width: 72,
    height: 72,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wearingArt: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  wearingEmpty: {
    backgroundColor: C.lift,
    borderColor: C.line,
    borderStyle: 'dashed',
  },
  wearingPlaceholder: {
    color: C.muted,
    fontSize: 28,
    fontWeight: '900',
  },
  wearingSlot: {
    color: C.gold,
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  wearingName: {
    color: C.pale,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },

  // ── Doll Picker ──
  dollPickerWrap: {
    backgroundColor: '#FFF7FB',
    borderRadius: 14,
    position: 'relative',
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#FFD2E5',
  },
  dollPickerHeader: {
    color: '#8D3162',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingLeft: 6,
  },
  dollPickerTop: {
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  dollPickerFillBtn: {
    minHeight: 28,
    borderRadius: 8,
    paddingHorizontal: 9,
    minWidth: 104,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: C.gold,
    borderWidth: 1,
    borderColor: '#E8BC2E',
  },
  dollPickerFillBtnOff: {
    opacity: 0.6,
  },
  dollPickerFillTxt: {
    color: '#3A1A2A',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  dollPickerRail: {
    gap: 8,
    paddingHorizontal: 4,
    paddingBottom: 2,
  },
  dollPickerCard: {
    width: 88,
    alignItems: 'center',
    gap: 4,
  },
  dollPickerCardOn: {
    transform: [{ scale: 1.02 }],
  },
  dollPickerCardNew: {
    opacity: 0.95,
  },
  dollPickerThumbWrap: {
    width: 88,
    height: 88,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#FFC1DC',
    backgroundColor: '#FFE5F0',
    position: 'relative',
  },
  dollPickerThumbWrapOn: {
    borderColor: '#8D3162',
    borderWidth: 3,
  },
  dollPickerMenuBtn: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dollPickerMenuBtnTxt: {
    color: '#3A1A2A',
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 18,
  },
  dollMenuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  dollMenuCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFF7FB',
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  dollMenuTitle: {
    color: '#3A1A2A',
    fontSize: 13,
    fontWeight: '900',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  dollMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 8,
  },
  dollMenuItemDanger: {
    backgroundColor: '#FFE5EE',
  },
  dollMenuItemTxt: {
    color: '#3A1A2A',
    fontSize: 14,
    fontWeight: '700',
  },
  dollMenuItemDangerTxt: {
    color: '#B51E56',
  },
  dollPickerThumb: {
    width: '100%',
    height: '100%',
  },
  dollPickerThumbPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFE5F0',
  },
  dollPickerInitial: {
    color: '#8D3162',
    fontSize: 36,
    fontWeight: '900',
  },
  dollPickerThumbNew: {
    backgroundColor: '#FFEFFA',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dollPickerNewIcon: {
    color: '#8D3162',
    fontSize: 38,
    fontWeight: '900',
  },
  dollPickerActiveBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    right: 6,
    backgroundColor: 'rgba(141,49,98,0.92)',
    paddingVertical: 3,
    borderRadius: 6,
    alignItems: 'center',
  },
  dollPickerActiveBadgeTxt: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  dollPickerGeneratingBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: C.gold,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  dollPickerGeneratingTxt: {
    color: '#3A1A2A',
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  dollPickerName: {
    color: '#3A1A2A',
    fontSize: 11,
    fontWeight: '900',
    textAlign: 'center',
    width: 88,
  },

  // Action sheet shown when tapping a doll thumbnail
  dollActionOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  dollActionBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  dollActionSheet: {
    backgroundColor: '#FFF7FB',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 14,
    paddingBottom: 28,
    paddingHorizontal: 18,
    gap: 10,
  },
  dollActionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  dollActionTitle: {
    color: '#3A1A2A',
    fontSize: 22,
    fontWeight: '900',
  },
  dollActionBtn: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#FFE5F0',
    borderWidth: 1,
    borderColor: '#FFC1DC',
  },
  dollActionTxt: {
    color: '#3A1A2A',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  dollActionPrimary: {
    backgroundColor: '#8D3162',
    borderColor: '#8D3162',
  },
  dollActionPrimaryTxt: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    textAlign: 'center',
  },
  dollActionGhost: {
    backgroundColor: 'transparent',
    borderColor: '#D8A4FF',
    borderStyle: 'dashed',
  },
  dollActionGhostTxt: {
    color: '#6E2A95',
    fontSize: 13,
    fontWeight: '900',
    textAlign: 'center',
  },

  // Shoot mode + custom scene builder
  shootModePanel: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 10,
    gap: 8,
  },
  shootModePanelVelvet: {
    borderColor: 'rgba(201,146,88,0.5)',
    backgroundColor: '#351421',
  },
  shootModeRow: {
    flexDirection: 'row',
    gap: 7,
    flexWrap: 'wrap',
  },
  shootModeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  shootModeBtnOn: {
    backgroundColor: C.gold,
    borderColor: C.gold,
  },
  shootModeTxt: {
    color: C.white,
    fontSize: 10,
    fontWeight: '900',
  },
  shootModeTxtOn: {
    color: C.black,
  },
  poseToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF9FC',
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  poseToggleIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  poseToggleCopy: {
    flex: 1,
    gap: 1,
  },
  poseToggleKicker: {
    color: C.rose,
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  poseToggleTxt: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
  },
  sceneOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 95,
    backgroundColor: '#FFD6E8',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  sceneCard: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '92%',
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FFF9FC',
    backgroundColor: 'rgba(255,249,252,0.96)',
    padding: 12,
    gap: 10,
  },
  sceneBody: {
    gap: 8,
    paddingBottom: 8,
  },
  scenePresetRail: {
    gap: 9,
    paddingRight: 12,
  },
  scenePresetCard: {
    width: 176,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    padding: 9,
    gap: 6,
  },
  scenePresetCardOn: {
    borderColor: C.gold,
    backgroundColor: '#FFF8D8',
  },
  scenePresetSwatch: {
    height: 74,
    borderRadius: 8,
    backgroundColor: '#3B1527',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FFD6E8',
  },
  scenePresetIcon: {
    color: '#E9C988',
    fontSize: 28,
    fontWeight: '900',
  },
  scenePresetTitle: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
  },
  scenePresetLesson: {
    color: C.pale,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
  },
  sceneLabel: {
    color: C.rose,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  sceneInput: {
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 10,
    color: C.black,
    fontWeight: '800',
  },

  // Cotton Club share card cropper
  shareOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 110,
    backgroundColor: '#FFD6E8',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  sharePanel: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '94%',
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FFF9FC',
    backgroundColor: 'rgba(255,249,252,0.96)',
    padding: 12,
    gap: 10,
  },
  shareTitle: {
    color: C.white,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: '900',
    marginTop: 2,
  },
  shareCropTabs: {
    flexDirection: 'row',
    gap: 7,
  },
  shareModeNotice: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB2CF',
    backgroundColor: '#FFF0F7',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  shareModeNoticeTxt: {
    color: C.white,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
  },
  tradingCard: {
    alignSelf: 'center',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FFE3EF',
    borderWidth: 6,
    borderStyle: 'dashed',
    borderColor: '#FFF9FC',
    shadowColor: '#8D3162',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
  },
  tradingImageWindow: {
    ...StyleSheet.absoluteFillObject,
  },
  tradingImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  cropBox: {
    position: 'absolute',
    left: 18,
    right: 18,
    top: 18,
    bottom: 18,
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.92)',
  },
  tradingBrand: {
    position: 'absolute',
    right: 10,
    top: 10,
    color: '#FFF9FC',
    backgroundColor: 'rgba(141,49,98,0.82)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    overflow: 'hidden',
  },
  tradingLowerThird: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(255,249,252,0.92)',
    borderWidth: 1,
    borderColor: '#FFB2CF',
    padding: 10,
  },
  tradingName: {
    color: C.white,
    fontSize: 20,
    fontWeight: '900',
  },
  tradingMeta: {
    color: C.pale,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginTop: 2,
  },
  cropControlGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
  shareLiveNote: {
    color: C.pale,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  cropBtn: {
    borderRadius: 8,
    backgroundColor: '#FFF0F7',
    borderWidth: 1,
    borderColor: '#FFB2CF',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  cropBtnTxt: {
    color: C.white,
    fontSize: 10,
    fontWeight: '900',
  },
});
