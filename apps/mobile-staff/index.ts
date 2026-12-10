import 'react-native-gesture-handler';
import { createElement } from 'react';
import { registerRootComponent } from 'expo';
import RoleApp from '@selaura/mobile-runtime';

registerRootComponent(() => createElement(RoleApp, { audience: 'staff' }));
