package monitor

import (
	"runtime"
	"time"

	"github.com/QuantumNous/new-api/common"
	customrouting "github.com/QuantumNous/new-api/custom/routing"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
)

type PerfPoint struct {
	BucketTs     int64   `json:"bucket_ts"`
	Requests     int64   `json:"requests"`
	SuccessRate  float64 `json:"success_rate"`
	AvgLatencyMs int64   `json:"avg_latency_ms"`
	AvgTtftMs    int64   `json:"avg_ttft_ms"`
}

type FailureStat struct {
	Code  string `json:"code"`
	Count int64  `json:"count"`
}

type Overview struct {
	GeneratedAt int64                       `json:"generated_at"`
	System      SystemInfo                  `json:"system"`
	Nodes       NodeInfo                    `json:"nodes"`
	Queue       QueueInfo                   `json:"queue"`
	Storage     StorageInfo                 `json:"storage"`
	Failures    FailureInfo                 `json:"failures"`
	Health      []customrouting.HealthState `json:"health"`
	Perf        []PerfPoint                 `json:"perf"`
}

type SystemInfo struct {
	Version        string  `json:"version"`
	StartTime      int64   `json:"start_time"`
	CPUUsage       float64 `json:"cpu_usage"`
	MemoryUsage    float64 `json:"memory_usage"`
	DiskUsage      float64 `json:"disk_usage"`
	CPUOverloaded  bool    `json:"cpu_overloaded"`
	MemOverloaded  bool    `json:"memory_overloaded"`
	DiskOverloaded bool    `json:"disk_overloaded"`
	Goroutines     int     `json:"goroutines"`
	AllocBytes     uint64  `json:"alloc_bytes"`
	NumGC          uint32  `json:"num_gc"`
}

type NodeInfo struct {
	Total  int `json:"total"`
	Online int `json:"online"`
}

type QueueInfo struct {
	UnfinishedTasks  int64 `json:"unfinished_tasks"`
	OldestTaskAgeSec int64 `json:"oldest_task_age_sec"`
	SystemPending    int64 `json:"system_pending"`
	SystemRunning    int64 `json:"system_running"`
	TransferPending  int64 `json:"transfer_pending"`
	TransferFailed   int64 `json:"transfer_failed"`
	TaskFailureTotal int64 `json:"task_failure_total"`
}

type StorageInfo struct {
	Assets    int64 `json:"assets"`
	TotalSize int64 `json:"total_size"`
	Backends  int64 `json:"backends"`
	Routes    int64 `json:"routes"`
}

type FailureInfo struct {
	Total   int64         `json:"total"`
	Unknown int64         `json:"unknown"`
	Top     []FailureStat `json:"top"`
}

func GetOverview() Overview {
	now := time.Now()
	status := common.GetSystemStatus()
	var mem runtime.MemStats
	runtime.ReadMemStats(&mem)
	overview := Overview{
		GeneratedAt: now.Unix(),
		System: SystemInfo{
			Version:        common.Version,
			StartTime:      common.StartTime,
			CPUUsage:       status.CPUUsage,
			MemoryUsage:    status.MemoryUsage,
			DiskUsage:      status.DiskUsage,
			CPUOverloaded:  status.CPUOverloaded,
			MemOverloaded:  status.MemoryOverloaded,
			DiskOverloaded: status.DiskOverloaded,
			Goroutines:     runtime.NumGoroutine(),
			AllocBytes:     mem.Alloc,
			NumGC:          mem.NumGC,
		},
		Health: customrouting.Snapshot(),
		Perf:   []PerfPoint{},
	}
	overview.Perf = perfSeries(now)
	overview.Queue = queueInfo(now)
	overview.Storage = storageInfo()
	overview.Nodes = nodeInfo(now)
	overview.Failures = failureInfo(overview.Queue.TaskFailureTotal)
	return overview
}

func perfSeries(now time.Time) []PerfPoint {
	if model.DB == nil {
		return []PerfPoint{}
	}
	cutoff := now.Unix() - now.Unix()%3600 - 23*3600
	var rows []struct {
		BucketTs  int64 `gorm:"column:bucket_ts"`
		Requests  int64 `gorm:"column:requests"`
		Success   int64 `gorm:"column:success_count"`
		Latency   int64 `gorm:"column:total_latency_ms"`
		Ttft      int64 `gorm:"column:ttft_sum_ms"`
		TtftCount int64 `gorm:"column:ttft_count"`
	}
	err := model.DB.Model(&model.PerfMetric{}).
		Select("bucket_ts, SUM(request_count) AS requests, SUM(success_count) AS success_count, SUM(total_latency_ms) AS total_latency_ms, SUM(ttft_sum_ms) AS ttft_sum_ms, SUM(ttft_count) AS ttft_count").
		Where("bucket_ts >= ?", cutoff).
		Group("bucket_ts").
		Order("bucket_ts ASC").
		Scan(&rows).Error
	if err != nil {
		return []PerfPoint{}
	}
	points := make([]PerfPoint, 0, len(rows))
	for _, row := range rows {
		point := PerfPoint{
			BucketTs: row.BucketTs,
			Requests: row.Requests,
		}
		if row.Requests > 0 {
			point.SuccessRate = float64(row.Success) / float64(row.Requests) * 100
			point.AvgLatencyMs = row.Latency / row.Requests
		}
		if row.TtftCount > 0 {
			point.AvgTtftMs = row.Ttft / row.TtftCount
		}
		points = append(points, point)
	}
	return points
}

func queueInfo(now time.Time) QueueInfo {
	info := QueueInfo{}
	if model.DB == nil {
		return info
	}
	_ = model.DB.Model(&model.Task{}).
		Where("status NOT IN ?", []string{string(model.TaskStatusSuccess), string(model.TaskStatusFailure)}).
		Count(&info.UnfinishedTasks).Error
	if info.UnfinishedTasks > 0 {
		var oldest int64
		if err := model.DB.Model(&model.Task{}).
			Where("status NOT IN ?", []string{string(model.TaskStatusSuccess), string(model.TaskStatusFailure)}).
			Select("COALESCE(MIN(submit_time), 0)").
			Scan(&oldest).Error; err == nil && oldest > 0 {
			info.OldestTaskAgeSec = now.Unix() - oldest
			if info.OldestTaskAgeSec < 0 {
				info.OldestTaskAgeSec = 0
			}
		}
	}
	_ = model.DB.Model(&model.SystemTask{}).Where("status = ?", model.SystemTaskStatusPending).Count(&info.SystemPending).Error
	_ = model.DB.Model(&model.SystemTask{}).Where("status = ?", model.SystemTaskStatusRunning).Count(&info.SystemRunning).Error
	_ = model.DB.Model(&customstore.CustomFileTransferJob{}).Where("status IN ?", []string{"pending", "processing"}).Count(&info.TransferPending).Error
	_ = model.DB.Model(&customstore.CustomFileTransferJob{}).Where("status = ?", "failed").Count(&info.TransferFailed).Error
	_ = model.DB.Model(&customstore.CustomTaskFailure{}).Count(&info.TaskFailureTotal).Error
	return info
}

func storageInfo() StorageInfo {
	info := StorageInfo{}
	if model.DB == nil {
		return info
	}
	_ = model.DB.Model(&customstore.CustomFileAsset{}).Count(&info.Assets).Error
	var total struct {
		Total int64
	}
	_ = model.DB.Model(&customstore.CustomFileAsset{}).Select("COALESCE(SUM(size), 0) AS total").Scan(&total).Error
	info.TotalSize = total.Total
	_ = model.DB.Model(&customstore.CustomStorageBackend{}).Where("enabled = ?", true).Count(&info.Backends).Error
	_ = model.DB.Model(&customstore.CustomStorageRoute{}).Where("enabled = ?", true).Count(&info.Routes).Error
	return info
}

func nodeInfo(now time.Time) NodeInfo {
	info := NodeInfo{}
	instances, err := model.ListSystemInstances()
	if err != nil {
		return info
	}
	info.Total = len(instances)
	for _, instance := range instances {
		if now.Unix()-instance.LastSeenAt <= model.SystemInstanceStaleAfterSeconds {
			info.Online++
		}
	}
	return info
}

func failureInfo(total int64) FailureInfo {
	info := FailureInfo{Total: total, Top: []FailureStat{}}
	if model.DB == nil {
		return info
	}
	var rows []FailureStat
	if err := model.DB.Model(&customstore.CustomTaskFailure{}).
		Select("normalized_code AS code, COUNT(*) AS count").
		Group("normalized_code").
		Order("count DESC").
		Limit(10).
		Scan(&rows).Error; err == nil && len(rows) > 0 {
		info.Top = rows
		for _, row := range rows {
			if row.Code == "task.failed.unknown" {
				info.Unknown = row.Count
			}
		}
	}
	return info
}
