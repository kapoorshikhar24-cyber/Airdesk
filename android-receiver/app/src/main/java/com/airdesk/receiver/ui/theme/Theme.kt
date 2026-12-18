package com.airdesk.receiver.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// AirDesk Brand Color Palette (Teal Accent, Dark Navy Surface, Crisp White Text)
val AirDeskTeal = Color(0xFF00B4D8)
val AirDeskTealDark = Color(0xFF0077B6)
val AirDeskNavy = Color(0xFF080C14)
val AirDeskNavySurface = Color(0xFF111827)
val AirDeskNavyCard = Color(0xFF182234)
val AirDeskEmerald = Color(0xFF10B981)
val AirDeskPurple = Color(0xFFA855F7)
val AirDeskTextPrimary = Color(0xFFF8FAFC)
val AirDeskTextSecondary = Color(0xFF94A3B8)

private val DarkColorScheme = darkColorScheme(
    primary = AirDeskTeal,
    secondary = AirDeskPurple,
    tertiary = AirDeskEmerald,
    background = AirDeskNavy,
    surface = AirDeskNavySurface,
    surfaceVariant = AirDeskNavyCard,
    onPrimary = Color.White,
    onSecondary = Color.White,
    onBackground = AirDeskTextPrimary,
    onSurface = AirDeskTextPrimary,
    onSurfaceVariant = AirDeskTextSecondary
)

@Composable
fun AirDeskTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = DarkColorScheme,
        content = content
    )
}
