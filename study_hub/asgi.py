import os
from django.core.asgi import get_asgi_application
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.auth import AuthMiddlewareStack
import room.routing  # Lát nữa sẽ tạo file này

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "study_hub.settings")

application = ProtocolTypeRouter(
    {
        "http": get_asgi_application(),
        "websocket": AuthMiddlewareStack(URLRouter(room.routing.websocket_urlpatterns)),
    }
)
