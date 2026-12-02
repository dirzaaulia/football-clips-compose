package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import com.dirzaaulia.footballclips.ui.navigation.NavDestination

@Composable
internal fun rememberAdaptiveTabNavigator(navController: NavHostController): (String) -> Unit {
    return remember(navController) {
        { route ->
            val currRoute = navController.currentBackStackEntry?.destination?.route
            if (currRoute == NavDestination.Store.route || currRoute == NavDestination.Info.route) {
                navController.popBackStack(NavDestination.Home.route, inclusive = false)
                if (route != NavDestination.Home.route) {
                    navController.navigate(route) {
                        popUpTo(navController.graph.findStartDestination().id) {
                            saveState = true
                        }
                        launchSingleTop = true
                        restoreState = true
                    }
                }
            } else {
                navController.navigate(route) {
                    popUpTo(navController.graph.findStartDestination().id) {
                        saveState = true
                    }
                    launchSingleTop = true
                    restoreState = true
                }
            }
        }
    }
}
