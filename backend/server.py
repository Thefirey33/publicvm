import static_ffmpeg

static_ffmpeg.add_paths()


from fastapi import FastAPI, HTTPException, status, WebSocket, WebSocketDisconnect
from contextlib import asynccontextmanager
from simple_rdp import RDPClient
from pydantic import BaseModel
from spnego.exceptions import InvalidCredentialError
from asyncio import IncompleteReadError
from starlette import websockets
from PIL import Image, ImageChops
import asyncio
import unicodedata
import httpx
import base64
import io
import logging
import os
import asyncio

logger = logging.getLogger(__name__)
logging.basicConfig(
    level=logging.INFO, format="%(asctime)s [%(name)s] %(levelname)s: %(message)s"
)
rdp_client: RDPClient | None = None


def check_for_rdp_connection(func):
    def inner_function():
        global rdp_client

        if not (rdp_client and rdp_client.is_connected):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="PublicVM Desktop Connection Not Initialized",
            )

        return func()

    return inner_function


async def attempt_rdp_connection():
    while not rdp_client.is_connected:
        try:
            await rdp_client.connect()
        except (IncompleteReadError, InvalidCredentialError, ConnectionError):
            logger.warning("Will retry connection in 5 seconds")
        await asyncio.sleep(2)


@asynccontextmanager
async def lifespan(app: FastAPI):
    global rdp_client

    rdp_client = RDPClient(
        host=os.environ["RDP_HOST"],
        username=os.environ["RDP_USERNAME_PASSWORD"],
        password=os.environ["RDP_USERNAME_PASSWORD"],
    )

    await attempt_rdp_connection()

    try:
        yield
    finally:
        if rdp_client and rdp_client.is_connected:
            await rdp_client.disconnect()


app = FastAPI(lifespan=lifespan)


def merge_dirty_rectangles(
    rectangles: list[tuple[int, int, int, int]],
) -> list[tuple[int, int, int, int]]:
    merged = sorted(rectangles)

    changed = True
    while changed:
        changed = False
        for i, rect_a in enumerate(merged):
            ax, ay, aw, ah = rect_a
            aright = ax + aw
            abottom = ay + ah

            for j in range(i + 1, len(merged)):
                bx, by, bw, bh = merged[j]
                bright = bx + bw
                bbottom = by + bh

                if ax <= bright and bx <= aright and ay <= bbottom and by <= abottom:
                    new_rect = (
                        min(ax, bx),
                        min(ay, by),
                        max(aright, bright) - min(ax, bx),
                        max(abottom, bbottom) - min(ay, by),
                    )
                    merged.pop(j)
                    merged[i] = new_rect
                    changed = True
                    break
            if changed:
                break

    return merged


def find_dirty_rectangles(
    previous: Image.Image,
    current: Image.Image,
    tile_size: int = 32,
) -> list[tuple[int, int, int, int]]:
    width, height = current.size
    rectangles: list[tuple[int, int, int, int]] = []

    for top in range(0, height, tile_size):
        bottom = min(top + tile_size, height)
        for left in range(0, width, tile_size):
            right = min(left + tile_size, width)
            previous_tile = previous.crop((left, top, right, bottom))
            current_tile = current.crop((left, top, right, bottom))

            if ImageChops.difference(previous_tile, current_tile).getbbox() is not None:
                rectangles.append((left, top, right - left, bottom - top))

    return merge_dirty_rectangles(rectangles)


class BaseModal(BaseModel):
    pass


class DiscordUserObject(BaseModal):
    username: str
    avatar: str


def encode_jpeg(image: Image.Image, quality: int = 85) -> bytes:
    buf = io.BytesIO()
    image.save(buf, format="WEBP", quality=quality, method=0)
    return base64.b64encode(buf.getvalue()).decode("ascii")


class MouseAction(BaseModal):

    type: str = "mouse"
    x: int
    y: int


class KeyboardAction(BaseModal):
    type: str = "key"
    key: str


action_pool: list[MouseAction | KeyboardAction] = []

mouse_preview: dict[str, tuple[int, int]] = {}
websocket_pool: list[WebSocket] = []


async def websocket_handle_control_handler(
    authorized_websocket_user: DiscordUserObject | None, websocket: WebSocket
):
    global mouse_preview
    global websocket_pool

    while rdp_client.is_connected:
        try:
            controller_data: dict = await websocket.receive_json()

            if not (
                controller_data.__contains__("x") and controller_data["x"] is int
            ) and (controller_data.__contains__("y") and controller_data["y"] is int):
                return

            if controller_data.__contains__("type"):
                match controller_data["type"]:
                    case "mouse":
                        await rdp_client.mouse_click(
                            controller_data["x"],
                            controller_data["y"],
                            max(1, controller_data["button"]),
                        )
                    case "keyboard":
                        await rdp_client.send_key(controller_data["key"])
                    case "mouse_preview":
                        mouse_preview[authorized_websocket_user.username] = [
                            controller_data["x"],
                            controller_data["y"],
                        ]

                        # Also send the mouse update whenever necessary.
                        if websocket not in websocket_pool:
                            websocket_pool.append(websocket)

                        # Really stupid hacks just to make the thing work.
                        for inner_socket in websocket_pool:
                            if not (
                                inner_socket.client_state
                                == websockets.WebSocketState.DISCONNECTED
                                or inner_socket.application_state
                                == websockets.WebSocketState.DISCONNECTED
                            ):
                                await inner_socket.send_json(
                                    {
                                        "type": "mouse_preview_update",
                                        "mouses": mouse_preview,
                                    }
                                )
                            else:
                                websocket_pool.remove(inner_socket)
        except (
            websockets.WebSocketDisconnect,
            websockets.WebSocketDisconnect,
            websockets.WebSocketDisconnected,
        ):
            mouse_preview.clear()
            websocket_pool.remove(websocket)


async def websocket_push_handler(websocket: WebSocket):
    global mouse_preview
    previous_frame: Image.Image | None = None
    frame_interval = 1.0 / max(rdp_client.capture_fps, 1)

    while rdp_client.is_connected:
        current_frame = await rdp_client.screenshot()
        current_frame = await asyncio.to_thread(current_frame.convert, "RGB")

        if previous_frame is None:
            frame_bytes = await asyncio.to_thread(encode_jpeg, current_frame)
            await websocket.send_json(
                {
                    "type": "keyframe",
                    "width": current_frame.width,
                    "height": current_frame.height,
                    "data": frame_bytes,
                    "mouses": mouse_preview,
                }
            )
        else:
            dirty_rectangles = await asyncio.to_thread(
                find_dirty_rectangles, previous_frame, current_frame
            )

            for x, y, width, height in dirty_rectangles:
                rect_image = current_frame.crop((x, y, x + width, y + height))
                rect_bytes = await asyncio.to_thread(encode_jpeg, rect_image)
                await websocket.send_json(
                    {
                        "type": "dirty_rect",
                        "x": x,
                        "y": y,
                        "width": width,
                        "height": height,
                        "data": rect_bytes,
                        "mouses": mouse_preview,
                    }
                )

        previous_frame = current_frame

        await asyncio.sleep(frame_interval)


@app.websocket("/")
async def video_stream(websocket: WebSocket):
    await websocket.accept()
    authorization_challenge = True
    authorized_websocket_user: DiscordUserObject | None = None

    while authorization_challenge:
        recieved_json_message = await websocket.receive_json()
        authentication_information = recieved_json_message["auth"]

        if authentication_information == "none":
            authorization_challenge = False
        else:
            headers = {"Authorization": f"Bearer {authentication_information}"}
            async with httpx.AsyncClient() as client:
                auth_check = (
                    await client.get(
                        "https://discord.com/api/users/@me", headers=headers
                    )
                ).json()

                authorized_websocket_user = DiscordUserObject(
                    username=unicodedata.normalize("NFC", auth_check["username"]),
                    avatar=auth_check["avatar"],
                )
                authorization_challenge = False

    if not rdp_client.is_connected:
        await attempt_rdp_connection()

    websocket_pool.append(websocket)
    push_task = asyncio.create_task(websocket_push_handler(websocket))
    controller_task = asyncio.create_task(
        websocket_handle_control_handler(authorized_websocket_user, websocket)
    )

    _, pending = await asyncio.wait(
        [push_task, controller_task], return_when=asyncio.FIRST_COMPLETED
    )

    for task in pending:
        task.cancel()
