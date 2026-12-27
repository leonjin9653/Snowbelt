"""How the collectors identify themselves to the sites they fetch from.

A descriptive User-Agent lets a resort see who is reading its page and how to
reach us (part of scraping politely). The "+URL" form is the usual way to say
"read about this bot here".
"""

# Sent to resort websites
USER_AGENT = "snowbelt/0.1 (+https://snowbeltski.com; student project; lrjin@uwaterloo.ca)"

# Sent to Open-Meteo
WEATHER_USER_AGENT = "snowbelt/0.1 (+https://snowbeltski.com; student project; github.com/leonjin9653/Snowbelt)"
