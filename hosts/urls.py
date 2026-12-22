from django.contrib.auth.views import LogoutView
from django.urls import path

from . import auth, views

app_name = 'hosts'
urlpatterns = [
    path('', views.guests, name='guests'),
    path('svar/<int:pk>/', views.reply, name='reply'),
    path('svar/<int:pk>/andra/', views.edit_reply, name='edit_reply'),
    path('svar/<int:pk>/ny-lank/', views.replace_link, name='replace_link'),
    path('svar/<int:pk>/platser/', views.give_places, name='give_places'),
    path('gaster.csv', views.export_guests, name='export'),
    path('inbjudningar/', views.invitation_list, name='invitations'),
    path('inbjudningar/nya/', views.add_invitations, name='add_invitations'),
    path('inbjudningar/<int:pk>/', views.change_invitation, name='change_invitation'),
    path('inbjudningar/<int:pk>/ta-bort/', views.remove_invitation, name='remove_invitation'),
    path('inbjudningar/koppla/', views.add_match, name='add_match'),
    path('inbjudningar/koppling/<int:pk>/angra/', views.remove_match, name='remove_match'),
    path('inbjudningar/avfarda/', views.dismiss_match, name='dismiss_match'),
    path('logg/', views.log, name='log'),
    path('logga-in/', auth.Login.as_view(), name='login'),
    path('logga-ut/', LogoutView.as_view(), name='logout'),   # POST only
]
