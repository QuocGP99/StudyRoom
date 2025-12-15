import json
from channels.generic.websocket import AsyncWebsocketConsumer


class RoomConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.room_name = self.scope["url_route"]["kwargs"]["room_name"]
        self.room_group_name = "study_%s" % self.room_name

        # Tham gia phòng
        await self.channel_layer.group_add(self.room_group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        # Rời phòng
        await self.channel_layer.group_discard(self.room_group_name, self.channel_name)

    async def receive(self, text_data):
        # Nhận dữ liệu từ Frontend gửi lên
        data = json.loads(text_data)

        # Gửi lại cho tất cả mọi người trong phòng
        await self.channel_layer.group_send(
            self.room_group_name,
            {"type": "broadcast_message", "data": data, "sender": self.channel_name},
        )

    async def broadcast_message(self, event):
        # Gửi về trình duyệt
        if (
            event["sender"] != self.channel_name
        ):  # Không gửi lại cho chính người vẽ (tránh lag)
            await self.send(text_data=json.dumps(event["data"]))
