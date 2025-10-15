import { App } from '@/app';
import { AuthRoute } from '@routes/auth.route';
import { UserRoute } from '@routes/users.route';
import { SchemaRoute } from '@routes/schema.route';
import { DynamicUserRoute } from '@routes/dynamic-user.route';
import { ImageRoute } from '@routes/image.route';
import { CameraRoute } from '@routes/camera.route';
import { EventRoute } from '@routes/event.route';
import { AttendanceRoute } from '@routes/attendance.route';
import { FaceSyncRoute } from '@routes/face-sync.route';
import { EmbeddingRoute } from '@routes/embedding.route';
import { ValidateEnv } from '@utils/validateEnv';

ValidateEnv();

const app = new App([
  new UserRoute(),
  new AuthRoute(),
  new SchemaRoute(),
  new DynamicUserRoute(),
  new ImageRoute(),
  new CameraRoute(),
  new EventRoute(),
  new AttendanceRoute(),
  new FaceSyncRoute(),
  new EmbeddingRoute(),
]);

app.listen();
