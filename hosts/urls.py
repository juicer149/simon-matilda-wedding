from django.contrib.auth.views import LogoutView
from django.urls import path

from . import auth, views

app_name = 'hosts'
urlpatterns = [
    path('', views.guests, name='guests'),
    path('svar/<int:pk>/', views.reply, name='reply'),
    path('svar/<int:pk>/andra/', views.edit_reply, name='edit_reply'),
    path('svar/<int:pk>/ny-lank/', views.replace_link, name='replace_link'),
    path('gaster.csv', views.export_guests, name='export'),
    path('kort/', views.card_list, name='cards'),
    path('kort/nya/', views.add_cards, name='add_cards'),
    path('kort/<int:pk>/', views.change_card, name='change_card'),
    path('kort/<int:pk>/ta-bort/', views.remove_card, name='remove_card'),
    path('kort/koppla/', views.add_match, name='add_match'),
    path('kort/koppling/<int:pk>/angra/', views.remove_match, name='remove_match'),
    path('kort/avfarda/', views.dismiss_match, name='dismiss_match'),
    path('logg/', views.log, name='log'),
    path('logga-in/', auth.Login.as_view(), name='login'),
    path('logga-ut/', LogoutView.as_view(), name='logout'),   # POST only
]
