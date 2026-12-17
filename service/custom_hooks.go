package service

import (
	"context"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

// TaskOutputPersistHook is installed by the custom extension layer. It runs
// after a task reaches SUCCESS so generated artifacts can be copied to the
// configured platform object storage.
var TaskOutputPersistHook func(ctx context.Context, task *model.Task)

// ScheduleTaskOutputPersist hands a completed task to the custom storage hook.
func ScheduleTaskOutputPersist(ctx context.Context, task *model.Task) {
	if TaskOutputPersistHook == nil || task == nil {
		return
	}
	TaskOutputPersistHook(ctx, task)
}

// RequestBodyRewriteHook lets the custom storage layer replace recognized
// input media references in the JSON request body before the upstream request
// is built.
var RequestBodyRewriteHook func(c *gin.Context, storage common.BodyStorage, channel *model.Channel) common.BodyStorage

func RewriteRequestBodyForChannel(c *gin.Context, storage common.BodyStorage, channel *model.Channel) common.BodyStorage {
	if RequestBodyRewriteHook == nil || storage == nil {
		return storage
	}
	return RequestBodyRewriteHook(c, storage, channel)
}
